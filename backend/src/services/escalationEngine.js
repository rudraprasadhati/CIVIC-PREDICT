const Escalation = require('../models/Escalation');
const Grievance = require('../models/Grievance');
const Department = require('../models/Department');
const { computeGrievanceRisk, getEffectivePolicy } = require('./predictionEngine');
const {
  createNotification,
  notifyAdmins,
  notifyDepartmentSupervisors,
} = require('./notificationService');

async function createIdempotentEscalation({
  grievance,
  triggerRule,
  level,
  reason,
  assignedTo = null,
}) {
  // Check existing active escalation for the same condition
  const existing = await Escalation.findOne({
    grievance: grievance._id,
    triggerRule,
    isActive: true,
  });

  if (existing) {
    return { escalation: existing, created: false };
  }

  try {
    const escalation = await Escalation.create({
      grievance: grievance._id,
      ticketId: grievance.ticketId,
      department: grievance.department || null,
      triggerRule,
      level,
      riskScoreAtTrigger: grievance.riskScore || 0,
      reason,
      assignedTo,
      status: 'Open',
      isActive: true,
      remarks: [
        {
          text: `Automated escalation created by rule ${triggerRule}: ${reason}`,
          addedByName: 'Proactive Escalation Engine',
          addedByRole: 'system',
          timestamp: new Date(),
        },
      ],
    });
    return { escalation, created: true };
  } catch (err) {
    // Concurrent insert protection via unique partial index
    if (err.code === 11000) {
      const concurrentExisting = await Escalation.findOne({
        grievance: grievance._id,
        triggerRule,
        isActive: true,
      });
      return { escalation: concurrentExisting, created: false };
    }
    throw err;
  }
}

async function evaluateEscalationRules(grievance, options = {}) {
  if (!grievance) return [];
  if (grievance.status === 'Resolved' || grievance.status === 'Rejected') {
    return [];
  }

  const now = options.now ? new Date(options.now) : new Date();
  const { thresholds } = await getEffectivePolicy(grievance.category);
  const createdEscalations = [];

  let deptHeadId = grievance.assignedOfficer || null;
  if (grievance.department) {
    const dept = await Department.findById(grievance.department).select('headOfficer').lean();
    if (dept?.headOfficer) {
      deptHeadId = dept.headOfficer;
    }
  }

  const isDeadlinePassed = new Date(grievance.slaDeadline).getTime() <= now.getTime();
  let grievanceModified = false;

  // Rule 4: SLA deadline passed -> mark breached & escalate
  if (isDeadlinePassed) {
    if (!grievance.slaBreached) {
      grievance.slaBreached = true;
      grievance.breachedAt = now;
      grievanceModified = true;
    }
    if (grievance.status !== 'Escalated') {
      grievance.status = 'Escalated';
      grievance.history.push({
        action: 'SLA Breach Auto-Escalation',
        status: 'Escalated',
        remarks: `SLA deadline (${new Date(grievance.slaDeadline).toISOString()}) elapsed without resolution.`,
        performedByName: 'Escalation Engine',
        performedByRole: 'system',
        timestamp: now,
      });
      grievanceModified = true;
    }

    const { escalation, created } = await createIdempotentEscalation({
      grievance,
      triggerRule: 'SLA_BREACHED',
      level: 'SLA Breach Escalation',
      reason: `SLA deadline elapsed for ${grievance.ticketId} (${grievance.category} in ${grievance.ward}).`,
      assignedTo: deptHeadId,
    });

    if (created && escalation) {
      createdEscalations.push(escalation);
      await Promise.all([
        notifyAdmins({
          type: 'SLA_BREACH',
          title: `SLA Breached: ${grievance.ticketId}`,
          message: `Ticket ${grievance.ticketId} (${grievance.ward}) has breached its ${grievance.slaDurationHours}h SLA and been escalated.`,
          grievance: grievance._id,
          escalation: escalation._id,
          severity: 'critical',
        }),
        notifyDepartmentSupervisors(grievance.department, {
          type: 'SLA_BREACH',
          title: `SLA Breach Alert: ${grievance.ticketId}`,
          message: `Immediate action required on breached grievance ${grievance.ticketId}.`,
          grievance: grievance._id,
          escalation: escalation._id,
          severity: 'critical',
        }),
        createNotification({
          recipient: grievance.citizen,
          type: 'SLA_BREACH',
          title: `Grievance Escalated: ${grievance.ticketId}`,
          message: `Your grievance ${grievance.ticketId} exceeded its target SLA and has been escalated to senior municipal supervisors.`,
          grievance: grievance._id,
          escalation: escalation._id,
          severity: 'warning',
        }),
      ]);
    }
  }

  const riskScore = grievance.riskScore || 0;

  // Rule 3: Risk >= 90 -> Urgent administrative intervention
  if (riskScore >= (thresholds.urgentAdminIntervention ?? 90)) {
    const { escalation, created } = await createIdempotentEscalation({
      grievance,
      triggerRule: 'URGENT_90',
      level: 'Urgent Admin Intervention',
      reason: `Critical heuristic breach risk score reached ${riskScore}/100 (threshold >= ${thresholds.urgentAdminIntervention ?? 90}).`,
      assignedTo: deptHeadId,
    });
    if (created && escalation) {
      createdEscalations.push(escalation);
      await notifyAdmins({
        type: 'ESCALATION',
        title: `Urgent Intervention Required: ${grievance.ticketId}`,
        message: `Risk score ${riskScore}/100 on ${grievance.category} (${grievance.ward}). Administrative intervention flagged.`,
        grievance: grievance._id,
        escalation: escalation._id,
        severity: 'critical',
      });
    }
  }

  // Rule 2: Risk >= 75 -> Notify supervisor and recommend escalation
  if (riskScore >= (thresholds.supervisorEscalation ?? 75)) {
    const { escalation, created } = await createIdempotentEscalation({
      grievance,
      triggerRule: 'HIGH_RISK_75',
      level: 'Supervisor Review',
      reason: `High breach risk score ${riskScore}/100 (threshold >= ${thresholds.supervisorEscalation ?? 75}). Supervisor review required.`,
      assignedTo: deptHeadId,
    });
    if (created && escalation) {
      createdEscalations.push(escalation);
      await Promise.all([
        notifyDepartmentSupervisors(grievance.department, {
          type: 'ESCALATION',
          title: `Supervisor Escalation: ${grievance.ticketId}`,
          message: `Grievance ${grievance.ticketId} has reached ${riskScore}/100 breach risk. Supervisor intervention recommended.`,
          grievance: grievance._id,
          escalation: escalation._id,
          severity: 'critical',
        }),
        notifyAdmins({
          type: 'ESCALATION',
          title: `High-Risk Escalation: ${grievance.ticketId}`,
          message: `Ticket ${grievance.ticketId} flagged for supervisor escalation (Risk ${riskScore}/100).`,
          grievance: grievance._id,
          escalation: escalation._id,
          severity: 'warning',
        }),
      ]);
    }
  }

  // Rule 1: Risk >= 50 -> Add to at-risk monitoring
  if (riskScore >= (thresholds.atRiskMonitoring ?? 50)) {
    const { escalation, created } = await createIdempotentEscalation({
      grievance,
      triggerRule: 'AT_RISK_50',
      level: 'At-Risk Monitoring',
      reason: `Heuristic breach risk score ${riskScore}/100 crossed at-risk monitoring threshold (>= ${thresholds.atRiskMonitoring ?? 50}).`,
      assignedTo: grievance.assignedOfficer || deptHeadId,
    });
    if (created && escalation) {
      createdEscalations.push(escalation);
      if (grievance.assignedOfficer) {
        await createNotification({
          recipient: grievance.assignedOfficer,
          type: 'AT_RISK',
          title: `At-Risk SLA Watch: ${grievance.ticketId}`,
          message: `Assigned complaint ${grievance.ticketId} is now in At-Risk monitoring (Risk ${riskScore}/100).`,
          grievance: grievance._id,
          escalation: escalation._id,
          severity: 'warning',
        });
      }
    }
  }

  // Rule 5: Repeated complaints -> Flag for systemic investigation
  if ((grievance.repeatCount || 0) >= (thresholds.repeatComplaintThreshold ?? 2)) {
    const { escalation, created } = await createIdempotentEscalation({
      grievance,
      triggerRule: 'REPEAT_COMPLAINT',
      level: 'Systemic Investigation',
      reason: `${grievance.repeatCount} similar/repeat complaints detected in ${grievance.ward} for ${grievance.category}.`,
      assignedTo: deptHeadId,
    });
    if (created && escalation) {
      createdEscalations.push(escalation);
      await notifyAdmins({
        type: 'ESCALATION',
        title: `Recurring Hotspot Flagged: ${grievance.ward}`,
        message: `Ticket ${grievance.ticketId} triggered systemic investigation due to ${grievance.repeatCount} repeat complaints in ${grievance.category}.`,
        grievance: grievance._id,
        escalation: escalation._id,
        severity: 'warning',
      });
    }
  }

  if (grievanceModified) {
    await grievance.save();
  }

  return createdEscalations;
}

async function runScheduledSlaAndRiskSweep(options = {}) {
  const activeGrievances = await Grievance.find({
    status: { $in: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
  });

  let scanned = 0;
  let newlyBreached = 0;
  let newEscalations = 0;

  for (const grievance of activeGrievances) {
    const wasBreached = grievance.slaBreached;
    await computeGrievanceRisk(grievance, {
      triggerEvent: options.triggerEvent || 'scheduled_sweep',
    });
    await grievance.save();

    const created = await evaluateEscalationRules(grievance);
    if (!wasBreached && grievance.slaBreached) {
      newlyBreached += 1;
    }
    newEscalations += created.length;
    scanned += 1;
  }

  return {
    scanned,
    newlyBreached,
    newEscalations,
    executedAt: new Date().toISOString(),
  };
}

module.exports = {
  createIdempotentEscalation,
  evaluateEscalationRules,
  runScheduledSlaAndRiskSweep,
};

