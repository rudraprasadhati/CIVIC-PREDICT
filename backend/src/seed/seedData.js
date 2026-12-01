const { connectDatabase, disconnectDatabase } = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const SLAConfiguration = require('../models/SLAConfiguration');
const Grievance = require('../models/Grievance');
const Prediction = require('../models/Prediction');
const Escalation = require('../models/Escalation');
const Notification = require('../models/Notification');
const Feedback = require('../models/Feedback');
const {
  BHUBANESWAR_WARDS,
  COMPLAINT_CATEGORIES,
  DEFAULT_CATEGORY_SLA_HOURS,
  DEFAULT_PREDICTION_WEIGHTS,
  DEFAULT_ESCALATION_THRESHOLDS,
} = require('../config/constants');
const { computeGrievanceRisk } = require('../services/predictionEngine');
const { evaluateEscalationRules } = require('../services/escalationEngine');

const LANDMARKS_BY_WARD = {
  'Ward 01 - Chandrasekharpur': ['Damana Square', 'Sailashree Vihar Phase II', 'NALCO Square', 'Kalinga Hospital Crossing'],
  'Ward 05 - Patia': ['KIIT Square', 'Infocity Avenue', 'Patia Station Road', 'Raghunathpur Main Lane'],
  'Ward 08 - Jayadev Vihar': ['Jayadev Vihar Overbridge', 'XIMB Chhak', 'Mayfair Lane', 'Ekta Park Sector 2'],
  'Ward 12 - Saheed Nagar': ['Rupali Square', 'Maharishi College Road', 'BMC Bhawani Mall Road', 'Janpath Service Lane'],
  'Ward 15 - Nayapalli': ['CRP Square', 'IRC Village N4', 'Behera Sahi Lane', 'Kalinga Stadium Gate 3'],
  'Ward 19 - Kharavela Nagar': ['Master Canteen Square', 'Unit III Market Road', 'Ram Mandir Lane', 'Sriya Talkies Chowk'],
  'Ward 24 - Bapuji Nagar': ['Bapuji Nagar Main Market', 'Sishu Bhawan Square', 'Forest Park Avenue', 'Aerodrome Colony'],
  'Ward 29 - Khandagiri': ['Khandagiri Square', 'Jagamara Lane', 'Dumduma Housing Board', 'SUM Hospital Road'],
  'Ward 34 - Rasulgarh': ['Rasulgarh Industrial Estate', 'Esplanade Flyover Ramp', 'Gothapatna Link Road', 'Palasuni Canal Road'],
  'Ward 41 - Old Town (Lingaraj)': ['Bindusagar Tank Road', 'Ratha Road Junction', 'Samantarapur Chhak', 'Kedar Gouri Lane'],
  'Ward 47 - Laxmisagar': ['Laxmisagar Canal Road', 'Chintamaniswar Temple Lane', 'Cuttack-Puri Bypass', 'Budheswari Colony'],
  'Ward 53 - Baramunda': ['Baramunda ISBT Gate', 'Fire Station Square', 'Delta Colony Road', 'Ruchika Market'],
};

const COMPLAINT_TEMPLATES = {
  'Roads and potholes': [
    'Deep waterlogged pothole cluster disrupting two-wheeler traffic',
    'Cracked asphalt and sunken manhole cover near main junction',
    'Damaged arterial carriageway causing peak-hour congestion',
    'Broken speed breaker and loose gravel hazard outside school',
  ],
  'Drainage and sewage': [
    'Blocked stormwater drain overflowing onto residential street',
    'Open sewerage chamber emitting foul odour near market lane',
    'Silted box-drain causing waterlogging after evening showers',
    'Collapsed drain slab creating pedestrian safety hazard',
  ],
  'Sanitation and waste management': [
    'Uncollected municipal solid waste pile overflowing bin point',
    'Irregular door-to-door garbage collection for past 4 days',
    'Blocked secondary waste transfer point near commercial complex',
    'Accumulated construction debris & litter along footpath',
  ],
  'Water supply': [
    'Low-pressure drinking water supply in morning distribution slot',
    'Buried supply pipeline leakage wasting treated water on street',
    'Turbid municipal tap water reported across 12 households',
    'Damaged public standpost valve continuously leaking',
  ],
  'Street lighting': [
    'Row of 8 LED streetlights non-functional along main stretch',
    'Flickering high-mast pole at busy intersection after sunset',
    'Damaged feeder pillar box causing dark zone near bus stop',
    'Loose overhead streetlight cable hanging near residential gate',
  ],
  'Public infrastructure': [
    'Damaged park boundary railing and broken public benches',
    'Non-functional public e-toilet facility near transit hub',
    'Collapsed footpath paver blocks creating trip hazard',
    'Faded pedestrian zebra crossing and missing signage',
  ],
  'Other civic issues': [
    'Stray cattle obstruction at major traffic signal',
    'Overgrown roadside tree branches blocking traffic signals',
    'Unauthorized commercial hoarding obstructing corner visibility',
    'Mosquito breeding stagnation in vacant municipal plot',
  ],
};

function seededPick(arr, idx) {
  return arr[idx % arr.length];
}

async function seedDatabase({ clearExisting = true } = {}) {
  if (clearExisting) {
    await Promise.all([
      Feedback.deleteMany({}),
      Notification.deleteMany({}),
      Escalation.deleteMany({}),
      Prediction.deleteMany({}),
      Grievance.deleteMany({}),
      SLAConfiguration.deleteMany({}),
      User.deleteMany({}),
      Department.deleteMany({}),
    ]);
  }

  // 1. Create 5 Municipal Departments (Bhubaneswar Smart City Corporation - Synthetic Demo)
  const departments = await Department.create([
    {
      name: 'Roads & Civil Engineering Wing',
      code: 'ENG-RD',
      description: 'Carriageway maintenance, pothole repairs, footpaths, and civic infrastructure.',
      categories: ['Roads and potholes', 'Public infrastructure'],
      contactEmail: 'roads@bmc-demo.civicpredict.in',
      contactPhone: '0674-2431001',
      historicalAvgResolutionHours: 64,
      historicalBreachRate: 24,
      activeWorkloadCapacity: 24,
    },
    {
      name: 'Stormwater Drainage & Sewerage Cell',
      code: 'DRN-SW',
      description: 'Desilting of primary/secondary drains, culvert repairs, and sewage overflow mitigation.',
      categories: ['Drainage and sewage'],
      contactEmail: 'drainage@bmc-demo.civicpredict.in',
      contactPhone: '0674-2431002',
      historicalAvgResolutionHours: 46,
      historicalBreachRate: 28,
      activeWorkloadCapacity: 18,
    },
    {
      name: 'Sanitation & Solid Waste Directorate',
      code: 'SAN-WM',
      description: 'Door-to-door collection, secondary bin clearance, and street sweeping.',
      categories: ['Sanitation and waste management'],
      contactEmail: 'sanitation@bmc-demo.civicpredict.in',
      contactPhone: '0674-2431003',
      historicalAvgResolutionHours: 20,
      historicalBreachRate: 12,
      activeWorkloadCapacity: 28,
    },
    {
      name: 'Urban Water Supply Division',
      code: 'WSS-WS',
      description: 'Pipeline leak rectification, pressure balancing, and potable water quality checks.',
      categories: ['Water supply'],
      contactEmail: 'water@bmc-demo.civicpredict.in',
      contactPhone: '0674-2431004',
      historicalAvgResolutionHours: 22,
      historicalBreachRate: 19,
      activeWorkloadCapacity: 20,
    },
    {
      name: 'Public Street Lighting & Electrical Wing',
      code: 'ELC-SL',
      description: 'LED streetlight maintenance, high-mast repair, and general civic electrical works.',
      categories: ['Street lighting', 'Other civic issues'],
      contactEmail: 'lighting@bmc-demo.civicpredict.in',
      contactPhone: '0674-2431005',
      historicalAvgResolutionHours: 32,
      historicalBreachRate: 15,
      activeWorkloadCapacity: 22,
    },
  ]);

  const deptByCategory = new Map();
  departments.forEach((d) => {
    d.categories.forEach((c) => deptByCategory.set(c, d));
  });

  // 2. Create Admin, 6 Department Officers, and 6 Citizens
  const admin = await User.create({
    name: 'Subhashis Mohanty',
    email: 'admin@civicpredict.in',
    password: 'Password@123',
    phone: '+91-9437011001',
    role: 'admin',
    designation: 'Chief Smart City Grievance Commissioner',
    employeeId: 'BMC-ADM-001',
    ward: 'Ward 19 - Kharavela Nagar',
  });

  const officers = await User.create([
    {
      name: 'Er. Pradeep Kumar Pattnaik',
      email: 'officer.roads@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9437022001',
      role: 'officer',
      department: departments[0]._id,
      designation: 'Executive Engineer (Roads)',
      employeeId: 'BMC-OFF-101',
      ward: 'Ward 12 - Saheed Nagar',
    },
    {
      name: 'Er. Ananya Dash',
      email: 'officer.drainage@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9437022002',
      role: 'officer',
      department: departments[1]._id,
      designation: 'Assistant Engineer (Drainage)',
      employeeId: 'BMC-OFF-102',
      ward: 'Ward 34 - Rasulgarh',
    },
    {
      name: 'Satyajit Behera',
      email: 'officer.sanitation@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9437022003',
      role: 'officer',
      department: departments[2]._id,
      designation: 'Zonal Sanitary Inspector',
      employeeId: 'BMC-OFF-103',
      ward: 'Ward 05 - Patia',
    },
    {
      name: 'Er. Lipsa Tripathy',
      email: 'officer.water@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9437022004',
      role: 'officer',
      department: departments[3]._id,
      designation: 'Sub-Divisional Officer (Water Supply)',
      employeeId: 'BMC-OFF-104',
      ward: 'Ward 15 - Nayapalli',
    },
    {
      name: 'Bikram Keshari Swain',
      email: 'officer.lighting@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9437022005',
      role: 'officer',
      department: departments[4]._id,
      designation: 'Junior Electrical Engineer',
      employeeId: 'BMC-OFF-105',
      ward: 'Ward 08 - Jayadev Vihar',
    },
    {
      name: 'Debashis Sahoo',
      email: 'officer.roads2@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9437022006',
      role: 'officer',
      department: departments[0]._id,
      designation: 'Assistant Civil Engineer',
      employeeId: 'BMC-OFF-106',
      ward: 'Ward 29 - Khandagiri',
    },
  ]);

  // Link head officers to departments
  for (let i = 0; i < 5; i += 1) {
    departments[i].headOfficer = officers[i]._id;
    await departments[i].save();
  }

  const citizens = await User.create([
    {
      name: 'Aarav Mishra',
      email: 'citizen@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9861033001',
      role: 'citizen',
      ward: 'Ward 12 - Saheed Nagar',
      address: 'Plot 214, Saheed Nagar, Bhubaneswar',
    },
    {
      name: 'Priyadarshini Panda',
      email: 'priya.panda@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9861033002',
      role: 'citizen',
      ward: 'Ward 05 - Patia',
      address: 'Flat 402, Patia Enclave, Bhubaneswar',
    },
    {
      name: 'Rakesh Rout',
      email: 'rakesh.rout@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9861033003',
      role: 'citizen',
      ward: 'Ward 15 - Nayapalli',
      address: 'N4/118, IRC Village, Nayapalli',
    },
    {
      name: 'Swati Senapati',
      email: 'swati.senapati@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9861033004',
      role: 'citizen',
      ward: 'Ward 34 - Rasulgarh',
      address: 'Quarter B-14, Rasulgarh',
    },
    {
      name: 'Manas Ranjan Jena',
      email: 'manas.jena@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9861033005',
      role: 'citizen',
      ward: 'Ward 41 - Old Town (Lingaraj)',
      address: 'Near Bindusagar Tank Road, Old Town',
    },
    {
      name: 'Niharika Biswal',
      email: 'niharika.biswal@civicpredict.in',
      password: 'Password@123',
      phone: '+91-9861033006',
      role: 'citizen',
      ward: 'Ward 29 - Khandagiri',
      address: 'Plot 88, Jagamara, Khandagiri',
    },
  ]);

  // 3. Create Global Policy & Category SLA Configurations
  await SLAConfiguration.create({
    configType: 'global',
    category: 'GLOBAL_POLICY',
    predictionWeights: DEFAULT_PREDICTION_WEIGHTS,
    escalationThresholds: DEFAULT_ESCALATION_THRESHOLDS,
    updatedBy: admin._id,
  });

  const historicalCatHours = {
    'Roads and potholes': 62,
    'Drainage and sewage': 44,
    'Sanitation and waste management': 19,
    'Water supply': 21,
    'Street lighting': 30,
    'Public infrastructure': 74,
    'Other civic issues': 48,
  };

  for (const cat of COMPLAINT_CATEGORIES) {
    const dept = deptByCategory.get(cat);
    await SLAConfiguration.create({
      configType: 'category',
      category: cat,
      department: dept ? dept._id : null,
      defaultSlaHours: DEFAULT_CATEGORY_SLA_HOURS[cat] || 48,
      historicalAvgResolutionHours: historicalCatHours[cat] || 40,
      severityMultipliers: {
        Low: 1.5,
        Medium: 1.0,
        High: 0.65,
        Critical: 0.4,
      },
      updatedBy: admin._id,
    });
  }

  // 4. Generate 125 realistic synthetic Bhubaneswar grievances
  const now = new Date();
  const totalCount = 125;
  const createdGrievances = [];

  for (let i = 0; i < totalCount; i += 1) {
    const category = seededPick(COMPLAINT_CATEGORIES, i * 3 + (i % 5));
    const wardObj = seededPick(BHUBANESWAR_WARDS, i * 5 + (i % 7));
    const landmarks = LANDMARKS_BY_WARD[wardObj.ward];
    const location = seededPick(landmarks, i);
    const templates = COMPLAINT_TEMPLATES[category];
    const title = seededPick(templates, i);
    const citizen = seededPick(citizens, i);
    const dept = deptByCategory.get(category);

    // Pick officer in dept
    const deptOfficers = officers.filter((o) => String(o.department) === String(dept._id));
    const officer = deptOfficers.length ? seededPick(deptOfficers, i) : null;

    const severities = ['Low', 'Medium', 'Medium', 'High', 'High', 'Critical'];
    const severity = seededPick(severities, i);

    const baseSla = DEFAULT_CATEGORY_SLA_HOURS[category] || 48;
    const mult = { Low: 1.5, Medium: 1.0, High: 0.65, Critical: 0.4 }[severity];
    const slaDurationHours = Math.max(4, Math.round(baseSla * mult));

    // Spread createdAt across last 18 days
    const daysAgo = (i % 18) + (i % 3) * 0.25;
    const createdAt = new Date(now.getTime() - daysAgo * 24 * 3600 * 1000);

    // Determine lifecycle bucket so we get realistic mix of resolved, active (low/med/high/critical risk), and breached
    const bucket = i % 10;
    let status = 'Assigned';
    let slaDeadline = new Date(createdAt.getTime() + slaDurationHours * 3600 * 1000);
    let resolvedAt = null;
    let slaBreached = false;
    let breachedAt = null;
    let repeatCount = 0;

    if (bucket <= 4) {
      // ~50% Resolved (spread across recent days)
      status = 'Resolved';
      const resolveFactor = bucket === 4 ? 1.25 : 0.45 + (i % 4) * 0.12; // 1 in 5 resolved tickets was breached
      resolvedAt = new Date(
        Math.min(
          now.getTime() - 1800 * 1000,
          createdAt.getTime() + slaDurationHours * resolveFactor * 3600 * 1000
        )
      );
      if (resolvedAt > slaDeadline) {
        slaBreached = true;
        breachedAt = new Date(slaDeadline.getTime() + 60000);
      }
    } else if (bucket === 5) {
      // Breached & Escalated active ticket
      status = 'Escalated';
      slaDeadline = new Date(now.getTime() - (2 + (i % 18)) * 3600 * 1000);
      slaBreached = true;
      breachedAt = new Date(slaDeadline.getTime() + 60000);
      repeatCount = i % 2 === 0 ? 2 : 1;
    } else if (bucket === 6) {
      // Critical / High-risk active ticket close to deadline
      status = i % 2 === 0 ? 'In Progress' : 'Assigned';
      const hoursLeft = 1.5 + (i % 5);
      slaDeadline = new Date(now.getTime() + hoursLeft * 3600 * 1000);
      repeatCount = i % 3 === 0 ? 2 : 0;
    } else if (bucket === 7) {
      // Medium / High risk active ticket
      status = i % 3 === 0 ? 'On Hold' : 'In Progress';
      const hoursLeft = Math.max(6, slaDurationHours * 0.35);
      slaDeadline = new Date(now.getTime() + hoursLeft * 3600 * 1000);
    } else if (bucket === 8) {
      // Fresh Open / Assigned low-medium risk
      status = i % 2 === 0 ? 'Open' : 'Assigned';
      slaDeadline = new Date(now.getTime() + slaDurationHours * 0.85 * 3600 * 1000);
    } else {
      // Reopened or Assigned with repeat hotspot
      status = i % 2 === 0 ? 'Reopened' : 'In Progress';
      slaDeadline = new Date(now.getTime() + (4 + (i % 14)) * 3600 * 1000);
      repeatCount = 2;
    }

    const jitterLat = (((i * 17) % 100) / 100 - 0.5) * 0.011;
    const jitterLng = (((i * 31) % 100) / 100 - 0.5) * 0.011;

    const ticketId = `BMC-2026-${String(1001 + i).padStart(6, '0')}`;
    const history = [
      {
        action: 'Grievance Submitted',
        status: 'Open',
        remarks: `Citizen reported ${category.toLowerCase()} issue near ${location}, ${wardObj.ward}.`,
        performedBy: citizen._id,
        performedByName: citizen.name,
        performedByRole: 'citizen',
        timestamp: createdAt,
      },
    ];

    if (status !== 'Open') {
      history.push({
        action: 'Auto-Routed & Assigned',
        status: 'Assigned',
        remarks: `Routed to ${dept.name}${officer ? ` and assigned to ${officer.name}` : ''}.`,
        performedByName: 'CivicPredict Router',
        performedByRole: 'system',
        timestamp: new Date(createdAt.getTime() + 15 * 60 * 1000),
      });
    }

    if (status === 'In Progress' || status === 'Resolved') {
      history.push({
        action: 'Field Inspection Started',
        status: 'In Progress',
        remarks: 'Field team dispatched for site verification and corrective work.',
        performedBy: officer ? officer._id : null,
        performedByName: officer ? officer.name : 'Field Team',
        performedByRole: 'officer',
        timestamp: new Date(createdAt.getTime() + 3 * 3600 * 1000),
      });
    }

    if (status === 'Resolved') {
      history.push({
        action: 'Status Updated to Resolved',
        status: 'Resolved',
        remarks: `Issue rectified at ${location} and verified by zonal engineering crew.`,
        performedBy: officer ? officer._id : null,
        performedByName: officer ? officer.name : 'Field Team',
        performedByRole: 'officer',
        timestamp: resolvedAt,
      });
    }

    const grievance = new Grievance({
      ticketId,
      citizen: citizen._id,
      title,
      category,
      description: `${title} at ${location} (${wardObj.ward}). Synthetic Bhubaneswar municipal test record for SLA breach prediction demo.`,
      severity,
      ward: wardObj.ward,
      location,
      coordinates: {
        lat: +(wardObj.lat + jitterLat).toFixed(5),
        lng: +(wardObj.lng + jitterLng).toFixed(5),
      },
      department: dept._id,
      assignedOfficer: status === 'Open' ? null : officer?._id || null,
      acceptedByOfficer: ['In Progress', 'Resolved', 'On Hold'].includes(status),
      slaDurationHours,
      slaDeadline,
      slaBreached,
      breachedAt,
      resolvedAt,
      resolutionRemarks:
        status === 'Resolved'
          ? `Corrective civic maintenance completed at ${location}.`
          : '',
      reopenedCount: status === 'Reopened' ? 1 : 0,
      status,
      repeatCount,
      history,
      createdAt,
      updatedAt: resolvedAt || now,
    });

    await grievance.save();
    createdGrievances.push(grievance);
  }

  // 5. Run predictive risk engine & escalation engine on all active grievances
  for (const g of createdGrievances) {
    await computeGrievanceRisk(g, { triggerEvent: 'seed_initialization', now });
    await g.save();
    if (g.status !== 'Resolved') {
      await evaluateEscalationRules(g, { now });
    }
  }

  // 6. Seed citizen feedback on a subset of resolved grievances
  const resolvedOnes = createdGrievances.filter((g) => g.status === 'Resolved').slice(0, 18);
  for (let i = 0; i < resolvedOnes.length; i += 1) {
    const g = resolvedOnes[i];
    const rating = [5, 4, 5, 3, 4, 5][i % 6];
    await Feedback.create({
      grievance: g._id,
      citizen: g.citizen,
      rating,
      timelinessRating: g.slaBreached ? 2 : rating,
      communicationRating: rating,
      resolvedSatisfactorily: rating >= 3,
      comment: g.slaBreached
        ? 'Work was completed well, though resolution took longer than initial SLA.'
        : 'Prompt field response and neat closure by municipal crew.',
    });
  }

  // Ensure demo citizen has at least one notification
  await Notification.create({
    recipient: citizens[0]._id,
    type: 'SYSTEM',
    title: 'Welcome to CivicPredict (Demo Mode)',
    message:
      'All municipal records shown in this environment are synthetic Bhubaneswar demonstration data.',
    severity: 'info',
  });

  const [escCount, predCount] = await Promise.all([
    Escalation.countDocuments(),
    Prediction.countDocuments(),
  ]);

  return {
    departments: departments.length,
    users: 1 + officers.length + citizens.length,
    grievances: createdGrievances.length,
    predictions: predCount,
    escalations: escCount,
    feedbacks: resolvedOnes.length,
  };
}

if (require.main === module) {
  (async () => {
    try {
      const dbInfo = await connectDatabase();
      console.log(`[CivicPredict Seed] Connected (${dbInfo.mode}). Seeding synthetic data...`);
      const summary = await seedDatabase({ clearExisting: true });
      console.log('[CivicPredict Seed] Completed:', summary);
      await disconnectDatabase();
      process.exit(0);
    } catch (err) {
      console.error('[CivicPredict Seed Error]', err.message);
      await disconnectDatabase();
      process.exit(1);
    }
  })();
}

module.exports = {
  seedDatabase,
};

