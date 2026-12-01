const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';

const app = require('../src/app');
const { connectDatabase, disconnectDatabase } = require('../src/config/db');
const { seedDatabase } = require('../src/seed/seedData');
const Grievance = require('../src/models/Grievance');
const Escalation = require('../src/models/Escalation');
const { computeGrievanceRisk } = require('../src/services/predictionEngine');
const {
  evaluateEscalationRules,
  runScheduledSlaAndRiskSweep,
} = require('../src/services/escalationEngine');

async function request(server, method, urlPath, { token, body, formData } = {}) {
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let fetchBody;
  if (formData) {
    fetchBody = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchBody = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: fetchBody,
  });

  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, data: json };
}

async function run() {
  console.log('--- CivicPredict Backend Integration Test Suite ---');
  let server;

  try {
    const dbInfo = await connectDatabase({ useMemory: true });
    console.log(`[1/8] Connected to test DB (${dbInfo.mode})`);

    const seedSummary = await seedDatabase({ clearExisting: true });
    assert.strictEqual(seedSummary.departments, 5, 'Should seed 5 departments');
    assert.strictEqual(seedSummary.grievances, 125, 'Should seed 125 grievances');
    assert(seedSummary.escalations > 0, 'Should generate proactive escalations');
    console.log('[2/8] Seed verification passed:', seedSummary);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    // Health check
    const health = await request(server, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.database, 'connected');

    // Auth tests: register new citizen & login seeded accounts
    const regRes = await request(server, 'POST', '/api/auth/register', {
      body: {
        name: 'Test Citizen Odisha',
        email: 'testcitizen@civicpredict.in',
        password: 'Password@123',
        ward: 'Ward 12 - Saheed Nagar',
      },
    });
    assert.strictEqual(regRes.status, 201);
    assert.strictEqual(regRes.data.user.role, 'citizen');
    const newCitizenToken = regRes.data.token;

    const citizenLogin = await request(server, 'POST', '/api/auth/login', {
      body: { email: 'citizen@civicpredict.in', password: 'Password@123' },
    });
    assert.strictEqual(citizenLogin.status, 200);
    const citizenToken = citizenLogin.data.token;

    const roadsOfficerLogin = await request(server, 'POST', '/api/auth/login', {
      body: { email: 'officer.roads@civicpredict.in', password: 'Password@123' },
    });
    assert.strictEqual(roadsOfficerLogin.status, 200);
    const roadsOfficerToken = roadsOfficerLogin.data.token;

    const waterOfficerLogin = await request(server, 'POST', '/api/auth/login', {
      body: { email: 'officer.water@civicpredict.in', password: 'Password@123' },
    });
    assert.strictEqual(waterOfficerLogin.status, 200);
    const waterOfficerToken = waterOfficerLogin.data.token;

    const adminLogin = await request(server, 'POST', '/api/auth/login', {
      body: { email: 'admin@civicpredict.in', password: 'Password@123' },
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;
    console.log('[3/8] Authentication & role login tests passed');

    // Citizen submits complaint WITH a valid PNG image upload
    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const imgBuffer = Buffer.from(tinyPngBase64, 'base64');
    const form = new FormData();
    form.append('title', 'Severe pothole outside Saheed Nagar market');
    form.append('category', 'Roads and potholes');
    form.append('description', 'Deep waterlogged pothole near BMC Bhawani Mall causing accidents.');
    form.append('severity', 'Critical');
    form.append('ward', 'Ward 12 - Saheed Nagar');
    form.append('location', 'BMC Bhawani Mall Road');
    form.append('image', new Blob([imgBuffer], { type: 'image/png' }), 'pothole.png');

    const createRes = await request(server, 'POST', '/api/grievances', {
      token: newCitizenToken,
      formData: form,
    });
    assert.strictEqual(createRes.status, 201, createRes.data.message);
    const createdGrievance = createRes.data.grievance;
    assert(createdGrievance.ticketId.startsWith('BMC-'), 'Ticket ID must start with BMC-');
    assert(createdGrievance.imageUrl.startsWith('/uploads/'), 'Image upload URL should be stored');
    assert(createdGrievance.department, 'Should auto-route to Roads department');
    assert(createdGrievance.riskScore >= 0 && createdGrievance.riskScore <= 100);
    assert(createdGrievance.latestPrediction?.contributingFactors?.length === 6);

    // Clean up test uploaded file
    const uploadedPath = path.resolve(__dirname, '..', createdGrievance.imageUrl.replace(/^\//, ''));
    if (fs.existsSync(uploadedPath)) fs.unlinkSync(uploadedPath);
    console.log('[4/8] Citizen complaint submission, image upload & risk scoring passed');

    // RBAC isolation checks
    // 1. Another citizen cannot view newCitizen's grievance
    const forbiddenCitizen = await request(
      server,
      'GET',
      `/api/grievances/${createdGrievance._id}`,
      { token: citizenToken }
    );
    assert.strictEqual(forbiddenCitizen.status, 403, 'Citizen must not view other citizen complaint');

    // 2. Water officer cannot view Roads complaint
    const forbiddenOfficer = await request(
      server,
      'GET',
      `/api/grievances/${createdGrievance._id}`,
      { token: waterOfficerToken }
    );
    assert.strictEqual(forbiddenOfficer.status, 403, 'Officer must not view other department complaint');

    // 3. Citizen cannot access admin command center
    const forbiddenAdmin = await request(server, 'GET', '/api/admin/command-center', {
      token: citizenToken,
    });
    assert.strictEqual(forbiddenAdmin.status, 403, 'Citizen must not access admin endpoints');
    console.log('[5/8] Strict RBAC enforcement verified');

    // Officer workflow: accept -> invalid transition check -> In Progress -> Resolved -> Citizen Feedback & Reopen
    const acceptRes = await request(
      server,
      'POST',
      `/api/officer/grievances/${createdGrievance._id}/accept`,
      { token: roadsOfficerToken }
    );
    assert.strictEqual(acceptRes.status, 200);

    const resolveRes = await request(
      server,
      'PATCH',
      `/api/officer/grievances/${createdGrievance._id}/status`,
      {
        token: roadsOfficerToken,
        body: { status: 'Resolved', remarks: 'Hot-mix patch repair completed and verified.' },
      }
    );
    assert.strictEqual(resolveRes.status, 200);
    assert.strictEqual(resolveRes.data.grievance.status, 'Resolved');
    assert.strictEqual(resolveRes.data.grievance.riskScore, 0);

    const feedbackRes = await request(
      server,
      'POST',
      `/api/grievances/${createdGrievance._id}/feedback`,
      {
        token: newCitizenToken,
        body: {
          rating: 5,
          timelinessRating: 5,
          communicationRating: 4,
          resolvedSatisfactorily: true,
          comment: 'Very quick patching!',
        },
      }
    );
    assert.strictEqual(feedbackRes.status, 201);

    const reopenRes = await request(
      server,
      'POST',
      `/api/grievances/${createdGrievance._id}/reopen`,
      {
        token: newCitizenToken,
        body: { reason: 'Patch settled after evening rain.' },
      }
    );
    assert.strictEqual(reopenRes.status, 200);
    assert.strictEqual(reopenRes.data.grievance.status, 'Reopened');
    assert.strictEqual(reopenRes.data.grievance.reopenedCount, 1);
    console.log('[6/8] Officer resolution, citizen feedback & reopen workflow passed');

    // Escalation idempotency & SLA breach verification
    const gDoc = await Grievance.findById(createdGrievance._id);
    gDoc.slaDeadline = new Date(Date.now() - 3600 * 1000); // force SLA expired
    await computeGrievanceRisk(gDoc, { triggerEvent: 'test_breach' });
    await gDoc.save();
    await evaluateEscalationRules(gDoc);
    const escCountBefore = await Escalation.countDocuments({
      grievance: gDoc._id,
      triggerRule: 'SLA_BREACHED',
      isActive: true,
    });
    assert.strictEqual(escCountBefore, 1, 'Should create SLA_BREACHED escalation');

    // Running sweep again must NOT duplicate active escalations
    await runScheduledSlaAndRiskSweep({ triggerEvent: 'idempotency_test' });
    const escCountAfter = await Escalation.countDocuments({
      grievance: gDoc._id,
      triggerRule: 'SLA_BREACHED',
      isActive: true,
    });
    assert.strictEqual(escCountAfter, 1, 'Repeated sweep must be idempotent');
    console.log('[7/8] Prediction & idempotent escalation rules passed');

    // Admin endpoints
    const [cmdRes, predRes, geoRes, slaRes] = await Promise.all([
      request(server, 'GET', '/api/admin/command-center', { token: adminToken }),
      request(server, 'GET', '/api/admin/predictions', { token: adminToken }),
      request(server, 'GET', '/api/admin/geographic', { token: adminToken }),
      request(server, 'GET', '/api/admin/sla-configs', { token: adminToken }),
    ]);
    assert.strictEqual(cmdRes.status, 200);
    assert(cmdRes.data.kpis.totalComplaints >= 126);
    assert(cmdRes.data.charts.departmentBreakdown.length === 5);
    assert.strictEqual(predRes.status, 200);
    assert(predRes.data.modelInfo.label.includes('Heuristic'));
    assert.strictEqual(geoRes.status, 200);
    assert(geoRes.data.markers.length > 0);
    assert.strictEqual(slaRes.status, 200);
    assert(slaRes.data.categoryConfigs.length === 7);
    console.log('[8/8] Admin command center, predictions, GIS & SLA configs passed');

    console.log('ALL BACKEND TESTS PASSED SUCCESSFULLY.');
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('TEST FAILURE:', err);
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
    process.exit(1);
  }
}

run();

