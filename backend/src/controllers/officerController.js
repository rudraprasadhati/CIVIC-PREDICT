const Grievance = require('../models/Grievance');
const Escalation = require('../models/Escalation');
const Department = require('../models/Department');
const { ALLOWED_STATUS_TRANSITIONS } = require('../config/constants');
const { AppError } = require('../middleware/errorHandler');
const { computeGrievanceRisk } = require('../services/predictionEngine');
const { evaluateEscalationRules } = require('../services/escalationEngine');
const { createNotification, notifyAdmins } = require('../services/notificationService');

function ensureOfficerDepartment(req) {
  const deptId = req.user.department?._id || req.user.department;
  if (!deptId) {
    throw new AppError('Your officer account is not linked to any department.', 403);
  }
  return deptId;
}

async function getOfficerDashboard(req, res, next) {
  try {
    const deptId = ensureOfficerDepartment(req);
    const activeStatuses = ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'];

    const [
      deptTotal,
      myAssignedCount,
      inProgressCount,
      highRiskCount,
      breachedCount,
      resolvedCount,
      activeEscalationsCount,
      urgentTickets,
    ] = await Promise.all([
      Grievance.countDocuments({ department: deptId, status: { $in: activeStatuses } }),
      Grievance.countDocuments({
        department: deptId,
        assignedOfficer: req.user._id,
        status: { $in: activeStatuses },
      }),
      Grievance.countDocuments({
        department: deptId,
        assignedOfficer: req.user._id,
        status: 'In Progress',
      }),
      Grievance.countDocuments({
        department: deptId,
        status: { $in: activeStatuses },
        riskScore: { $gte: 50 },
      }),
      Grievance.countDocuments({
        department: deptId,
        status: { $in: activeStatuses },
        slaBreached: true,
      }),
      Grievance.countDocuments({
        department: deptId,
        status: 'Resolved',
      }),
      Escalation.countDocuments({
        department: deptId,
        isActive: true,
      }),
      Grievance.find({
        department: deptId,
        status: { $in: activeStatuses },
      })
        .populate('citizen', 'name ward')
        .populate('assignedOfficer', 'name designation')
        .sort({ riskScore: -1, slaDeadline: 1 })
        .limit(8)
        .lean(),
    ]);

    const department = await Department.findById(deptId).lean();

    res.json({
      success: true,
      department,
      stats: {
        deptActiveTotal: deptTotal,
        myAssignedCount,
        inProgressCount,
        highRiskCount,
        breachedCount,
        resolvedCount,
        activeEscalationsCount,
      },
      urgentTickets,
    });
  } catch (err) {
    next(err);
  }
}

async function acceptAssignment(req, res, next) {
  try {
    const deptId = ensureOfficerDepartment(req);
    const grievance = await Grievance.findById(req.params.id);
    if (!grievance) {
      throw new AppError('Grievance not found.', 404);
    }
    if (String(grievance.department) !== String(deptId)) {
      throw new AppError('You can only accept grievances within your department.', 403);
    }

    const now = new Date();
    grievance.assignedOfficer = req.user._id;
    grievance.acceptedByOfficer = true;
    if (grievance.status === 'Open' || grievance.status === 'Reopened') {
      grievance.status = 'Assigned';
    }

    grievance.history.push({
      action: 'Assignment Accepted',
      status: grievance.status,
      remarks: `Accepted by officer ${req.user.name}.`,
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByRole: req.user.role,
      timestamp: now,
    });

    await computeGrievanceRisk(grievance, { triggerEvent: 'officer_accepted', now });
    await grievance.save();

    await createNotification({
      recipient: grievance.citizen,
      type: 'ASSIGNED',
      title: `Officer Assigned: ${grievance.ticketId}`,
      message: `${req.user.name} (${req.user.designation || 'Department Officer'}) has accepted your complaint.`,
      grievance: grievance._id,
      severity: 'info',
    });

    res.json({
      success: true,
      message: `Assignment accepted for ${grievance.ticketId}.`,
      grievance,
    });
  } catch (err) {
    next(err);
  }
}

async function updateGrievanceStatus(req, res, next) {
  try {
    const deptId = ensureOfficerDepartment(req);
    const { status, remarks = '' } = req.body;

    if (!status) {
      throw new AppError('Target status is required.', 400);
    }

    const grievance = await Grievance.findById(req.params.id);
    if (!grievance) {
      throw new AppError('Grievance not found.', 404);
    }
    if (String(grievance.department) !== String(deptId)) {
      throw new AppError('You are only authorized to update grievances in your department.', 403);
    }

    const allowedNext = ALLOWED_STATUS_TRANSITIONS[grievance.status] || [];
    if (status !== grievance.status && !allowedNext.includes(status)) {
      throw new AppError(
        `Invalid status transition from "${grievance.status}" to "${status}". Allowed: ${allowedNext.join(', ') || 'none'}.`,
        400
      );
    }

    if (status === 'Resolved' && !String(remarks).trim() && !req.file) {
      throw new AppError(
        'Please provide resolution remarks or upload resolution evidence before marking Resolved.',
        400
      );
    }

    const now = new Date();
    const prevStatus = grievance.status;
    grievance.status = status;
    if (!grievance.assignedOfficer) {
      grievance.assignedOfficer = req.user._id;
    }
    grievance.acceptedByOfficer = true;

    if (req.file) {
      grievance.resolutionImageUrl = `/uploads/${req.file.filename}`;
    }

    if (status === 'Resolved') {
      grievance.resolvedAt = now;
      grievance.resolutionRemarks = String(remarks).trim();
      // Auto-resolve active escalations when grievance is resolved
      await Escalation.updateMany(
        { grievance: grievance._id, isActive: true },
        {
          $set: {
            status: 'Resolved',
            isActive: false,
            resolvedBy: req.user._id,
            resolvedAt: now,
            resolutionNotes: `Underlying grievance ${grievance.ticketId} marked Resolved.`,
          },
        }
      );
    }

    grievance.history.push({
      action: prevStatus === status ? 'Officer Remark Added' : `Status Updated to ${status}`,
      status,
      remarks: String(remarks).trim() || `Status changed from ${prevStatus} to ${status}.`,
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByRole: req.user.role,
      timestamp: now,
    });

    await computeGrievanceRisk(grievance, { triggerEvent: 'status_update', now });
    await grievance.save();

    if (status !== 'Resolved' && status !== 'Rejected') {
      await evaluateEscalationRules(grievance, { now });
    }

    await createNotification({
      recipient: grievance.citizen,
      type: 'STATUS_UPDATED',
      title: `Update on ${grievance.ticketId}: ${status}`,
      message:
        String(remarks).trim() ||
        `Your grievance status is now ${status}.`,
      grievance: grievance._id,
      severity: status === 'Resolved' ? 'success' : 'info',
    });

    const updated = await Grievance.findById(grievance._id)
      .populate('citizen', 'name email phone ward')
      .populate('department', 'name code')
      .populate('assignedOfficer', 'name email designation')
      .populate('latestPrediction');

    res.json({
      success: true,
      message: `Grievance ${grievance.ticketId} updated to ${status}.`,
      grievance: updated,
    });
  } catch (err) {
    next(err);
  }
}

async function requestReassignment(req, res, next) {
  try {
    const deptId = ensureOfficerDepartment(req);
    const { reason, suggestedDepartment } = req.body;

    if (!reason || String(reason).trim().length < 8) {
      throw new AppError(
        'Please provide a clear justification (at least 8 characters) for reassignment.',
        400
      );
    }

    const grievance = await Grievance.findById(req.params.id);
    if (!grievance) {
      throw new AppError('Grievance not found.', 404);
    }
    if (String(grievance.department) !== String(deptId)) {
      throw new AppError('You can only request reassignment for grievances in your department.', 403);
    }

    grievance.reassignmentRequest = {
      requested: true,
      requestedBy: req.user._id,
      reason: String(reason).trim(),
      suggestedDepartment: suggestedDepartment || null,
      status: 'Pending',
      reviewedBy: null,
      reviewedAt: null,
    };

    grievance.history.push({
      action: 'Reassignment Requested',
      status: grievance.status,
      remarks: `Justification: ${String(reason).trim()}`,
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByRole: req.user.role,
      timestamp: new Date(),
    });

    await grievance.save();

    await notifyAdmins({
      type: 'REASSIGNMENT',
      title: `Reassignment Request: ${grievance.ticketId}`,
      message: `${req.user.name} requested reassignment for ${grievance.ticketId}: ${String(reason).trim()}`,
      grievance: grievance._id,
      severity: 'warning',
    });

    res.json({
      success: true,
      message: 'Reassignment request submitted to Administrator.',
      grievance,
    });
  } catch (err) {
    next(err);
  }
}

async function getRiskMonitoring(req, res, next) {
  try {
    const deptId = ensureOfficerDepartment(req);
    const grievances = await Grievance.find({
      department: deptId,
      status: { $in: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
      $or: [{ riskScore: { $gte: 30 } }, { slaBreached: true }],
    })
      .populate('citizen', 'name ward')
      .populate('assignedOfficer', 'name designation')
      .populate('latestPrediction')
      .sort({ riskScore: -1, slaDeadline: 1 })
      .lean();

    res.json({
      success: true,
      grievances,
    });
  } catch (err) {
    next(err);
  }
}

async function getOfficerEscalations(req, res, next) {
  try {
    const deptId = ensureOfficerDepartment(req);
    const { status, activeOnly } = req.query;

    const filter = { department: deptId };
    if (status) filter.status = status;
    if (activeOnly === 'true') filter.isActive = true;

    const escalations = await Escalation.find(filter)
      .populate('grievance', 'ticketId category severity ward location status riskScore riskCategory slaDeadline slaBreached')
      .populate('assignedTo', 'name email designation')
      .populate('department', 'name code')
      .sort({ isActive: -1, riskScoreAtTrigger: -1, createdAt: -1 })
      .lean();

    res.json({
      success: true,
      escalations,
    });
  } catch (err) {
    next(err);
  }
}

async function updateOfficerEscalation(req, res, next) {
  try {
    const deptId = ensureOfficerDepartment(req);
    const { status, remark } = req.body;

    const escalation = await Escalation.findById(req.params.id);
    if (!escalation) {
      throw new AppError('Escalation record not found.', 404);
    }
    if (String(escalation.department) !== String(deptId)) {
      throw new AppError('You are only authorized to manage escalations in your department.', 403);
    }

    if (status) {
      if (!['Open', 'Acknowledged', 'In Progress', 'Resolved'].includes(status)) {
        throw new AppError('Invalid escalation status for officer.', 400);
      }
      escalation.status = status;
      if (status === 'Resolved') {
        escalation.isActive = false;
        escalation.resolvedBy = req.user._id;
        escalation.resolvedAt = new Date();
        if (remark) escalation.resolutionNotes = String(remark).trim();
      }
    }

    if (remark && String(remark).trim()) {
      escalation.remarks.push({
        text: String(remark).trim(),
        addedBy: req.user._id,
        addedByName: req.user.name,
        addedByRole: req.user.role,
        timestamp: new Date(),
      });
    }

    await escalation.save();

    res.json({
      success: true,
      message: 'Escalation updated successfully.',
      escalation,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOfficerDashboard,
  acceptAssignment,
  updateGrievanceStatus,
  requestReassignment,
  getRiskMonitoring,
  getOfficerEscalations,
  updateOfficerEscalation,
};

