const Grievance = require('../models/Grievance');
const Prediction = require('../models/Prediction');
const Escalation = require('../models/Escalation');
const Feedback = require('../models/Feedback');
const { AppError } = require('../middleware/errorHandler');
const {
  generateTicketId,
  resolveDepartmentForCategory,
  calculateSlaForCategoryAndSeverity,
  selectLeastLoadedOfficer,
  resolveCoordinates,
} = require('../services/grievanceService');
const { detectDuplicateComplaints } = require('../services/duplicateDetector');
const { computeGrievanceRisk } = require('../services/predictionEngine');
const { evaluateEscalationRules } = require('../services/escalationEngine');
const { createNotification } = require('../services/notificationService');

async function createGrievance(req, res, next) {
  try {
    const {
      title,
      category,
      description,
      severity = 'Medium',
      ward,
      location,
      lat,
      lng,
    } = req.body;

    if (!category || !description || !ward || !location) {
      throw new AppError(
        'Category, description, ward, and location are required.',
        400
      );
    }

    const now = new Date();
    const ticketId = await generateTicketId();
    const department = await resolveDepartmentForCategory(category);
    const { slaDurationHours, slaDeadline } = await calculateSlaForCategoryAndSeverity(
      category,
      severity,
      now
    );
    const officer = department ? await selectLeastLoadedOfficer(department._id) : null;
    const coordinates = resolveCoordinates(ward, lat, lng);

    const dupResult = await detectDuplicateComplaints({
      category,
      ward,
      location,
      title,
      description,
      coordinates,
    });

    const imageUrl = req.file ? `/uploads/${req.file.filename}` : '';
    const initialStatus = officer ? 'Assigned' : 'Open';

    const history = [
      {
        action: 'Grievance Submitted',
        status: 'Open',
        remarks: `Registered by citizen ${req.user.name} for ${ward}.`,
        performedBy: req.user._id,
        performedByName: req.user.name,
        performedByRole: req.user.role,
        timestamp: now,
      },
    ];

    if (department) {
      history.push({
        action: 'Auto-Routed to Department',
        status: initialStatus,
        remarks: officer
          ? `Routed to ${department.name} and assigned to ${officer.name}.`
          : `Routed to ${department.name}; awaiting officer assignment.`,
        performedByName: 'CivicPredict Router',
        performedByRole: 'system',
        timestamp: now,
      });
    }

    const grievance = await Grievance.create({
      ticketId,
      citizen: req.user._id,
      title: title ? String(title).trim() : `${category} near ${location}`,
      category,
      description: String(description).trim(),
      severity,
      ward,
      location: String(location).trim(),
      coordinates,
      imageUrl,
      department: department ? department._id : null,
      assignedOfficer: officer ? officer._id : null,
      slaDurationHours,
      slaDeadline,
      status: initialStatus,
      repeatCount: dupResult.repeatCount,
      possibleDuplicates: dupResult.possibleDuplicates.map((d) => ({
        grievance: d.grievance,
        ticketId: d.ticketId,
        similarityScore: d.similarityScore,
      })),
      history,
    });

    await computeGrievanceRisk(grievance, { triggerEvent: 'created', now });
    await grievance.save();

    await evaluateEscalationRules(grievance, { now });

    await createNotification({
      recipient: req.user._id,
      type: 'GRIEVANCE_CREATED',
      title: `Grievance Registered: ${grievance.ticketId}`,
      message: `Your ${category} complaint has been registered with ${slaDurationHours}h SLA.`,
      grievance: grievance._id,
      severity: 'info',
    });

    if (officer) {
      await createNotification({
        recipient: officer._id,
        type: 'ASSIGNED',
        title: `New Ticket Assigned: ${grievance.ticketId}`,
        message: `${severity} priority ${category} grievance in ${ward} assigned to you (Risk: ${grievance.riskScore}/100).`,
        grievance: grievance._id,
        severity: grievance.riskScore >= 75 ? 'critical' : 'info',
      });
    }

    const populated = await Grievance.findById(grievance._id)
      .populate('citizen', 'name email phone ward')
      .populate('department', 'name code')
      .populate('assignedOfficer', 'name email designation')
      .populate('latestPrediction');

    res.status(201).json({
      success: true,
      message: `Grievance ${grievance.ticketId} submitted successfully.`,
      grievance: populated,
      duplicateInfo: dupResult,
    });
  } catch (err) {
    next(err);
  }
}

async function checkDuplicatePreview(req, res, next) {
  try {
    const { category, ward, location, title, description, lat, lng } = req.body;
    if (!category || !ward || !location) {
      return res.json({ success: true, possibleDuplicates: [], repeatCount: 0 });
    }
    const result = await detectDuplicateComplaints({
      category,
      ward,
      location,
      title,
      description,
      coordinates: lat && lng ? { lat: Number(lat), lng: Number(lng) } : null,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

async function listGrievances(req, res, next) {
  try {
    const {
      search = '',
      category,
      status,
      severity,
      riskCategory,
      ward,
      department,
      assignedToMe,
      breachedOnly,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 15,
    } = req.query;

    const filter = {};

    // Strict RBAC enforcement
    if (req.user.role === 'citizen') {
      filter.citizen = req.user._id;
    } else if (req.user.role === 'officer') {
      if (!req.user.department) {
        return res.json({
          success: true,
          grievances: [],
          pagination: { total: 0, page: 1, limit: 15, totalPages: 0 },
        });
      }
      filter.department = req.user.department._id || req.user.department;
      if (assignedToMe === 'true') {
        filter.assignedOfficer = req.user._id;
      }
    } else if (req.user.role === 'admin' && department) {
      filter.department = department;
    }

    if (category) filter.category = category;
    if (severity) filter.severity = severity;
    if (riskCategory) filter.riskCategory = riskCategory;
    if (ward) filter.ward = ward;

    if (status === 'Breached' || breachedOnly === 'true') {
      filter.slaBreached = true;
    } else if (status) {
      filter.status = status;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { ticketId: regex },
        { title: regex },
        { description: regex },
        { location: regex },
        { ward: regex },
      ];
    }

    const allowedSortFields = new Set([
      'createdAt',
      'slaDeadline',
      'riskScore',
      'severity',
      'status',
      'ticketId',
    ]);
    const safeSortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
    const safeSortOrder = sortOrder === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));
    const skip = (pageNum - 1) * limitNum;

    const [grievances, total] = await Promise.all([
      Grievance.find(filter)
        .populate('citizen', 'name email phone ward')
        .populate('department', 'name code')
        .populate('assignedOfficer', 'name email designation')
        .sort({ [safeSortField]: safeSortOrder })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Grievance.countDocuments(filter),
    ]);

    res.json({
      success: true,
      grievances,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getGrievanceById(req, res, next) {
  try {
    const grievance = await Grievance.findById(req.params.id)
      .populate('citizen', 'name email phone ward')
      .populate('department', 'name code contactEmail contactPhone')
      .populate('assignedOfficer', 'name email phone designation employeeId')
      .populate('latestPrediction')
      .populate('reassignmentRequest.suggestedDepartment', 'name code');

    if (!grievance) {
      throw new AppError('Grievance not found.', 404);
    }

    // RBAC check
    if (
      req.user.role === 'citizen' &&
      String(grievance.citizen._id) !== String(req.user._id)
    ) {
      throw new AppError('You are only authorized to view your own complaints.', 403);
    }
    if (req.user.role === 'officer') {
      const userDeptId = String(req.user.department?._id || req.user.department || '');
      const grievanceDeptId = String(grievance.department?._id || '');
      if (!userDeptId || userDeptId !== grievanceDeptId) {
        throw new AppError(
          'You are only authorized to view complaints assigned to your department.',
          403
        );
      }
    }

    const [predictions, escalations, feedback] = await Promise.all([
      Prediction.find({ grievance: grievance._id })
        .sort({ calculatedAt: -1 })
        .limit(10)
        .lean(),
      Escalation.find({ grievance: grievance._id })
        .populate('assignedTo', 'name email role')
        .sort({ createdAt: -1 })
        .lean(),
      Feedback.findOne({ grievance: grievance._id }).lean(),
    ]);

    res.json({
      success: true,
      grievance,
      predictions,
      escalations,
      feedback,
    });
  } catch (err) {
    next(err);
  }
}

async function reopenGrievance(req, res, next) {
  try {
    const { reason } = req.body;
    if (!reason || String(reason).trim().length < 5) {
      throw new AppError('Please provide a reason (at least 5 characters) to reopen.', 400);
    }

    const grievance = await Grievance.findById(req.params.id);
    if (!grievance) {
      throw new AppError('Grievance not found.', 404);
    }

    if (String(grievance.citizen) !== String(req.user._id)) {
      throw new AppError('You can only reopen your own complaints.', 403);
    }

    if (!['Resolved', 'Rejected'].includes(grievance.status)) {
      throw new AppError(
        `Only Resolved or Rejected complaints can be reopened (current status: ${grievance.status}).`,
        400
      );
    }

    const now = new Date();
    grievance.status = 'Reopened';
    grievance.reopenedCount = (grievance.reopenedCount || 0) + 1;
    grievance.resolvedAt = null;
    // Grant a fresh 24-hour resolution SLA window if deadline already passed
    if (new Date(grievance.slaDeadline) <= now) {
      grievance.slaDeadline = new Date(now.getTime() + 24 * 3600 * 1000);
      grievance.slaBreached = false;
    }

    grievance.history.push({
      action: 'Complaint Reopened by Citizen',
      status: 'Reopened',
      remarks: String(reason).trim(),
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByRole: req.user.role,
      timestamp: now,
    });

    await computeGrievanceRisk(grievance, { triggerEvent: 'reopened', now });
    await grievance.save();
    await evaluateEscalationRules(grievance, { now });

    if (grievance.assignedOfficer) {
      await createNotification({
        recipient: grievance.assignedOfficer,
        type: 'STATUS_UPDATED',
        title: `Grievance Reopened: ${grievance.ticketId}`,
        message: `Citizen reopened ${grievance.ticketId}: "${String(reason).trim()}".`,
        grievance: grievance._id,
        severity: 'warning',
      });
    }

    res.json({
      success: true,
      message: `Grievance ${grievance.ticketId} has been reopened.`,
      grievance,
    });
  } catch (err) {
    next(err);
  }
}

async function submitFeedback(req, res, next) {
  try {
    const {
      rating,
      timelinessRating = 4,
      communicationRating = 4,
      resolvedSatisfactorily = true,
      comment = '',
    } = req.body;

    const grievance = await Grievance.findById(req.params.id);
    if (!grievance) {
      throw new AppError('Grievance not found.', 404);
    }

    if (String(grievance.citizen) !== String(req.user._id)) {
      throw new AppError('You can only submit feedback for your own complaints.', 403);
    }

    if (grievance.status !== 'Resolved') {
      throw new AppError('Feedback can only be submitted once a complaint is Resolved.', 400);
    }

    const existing = await Feedback.findOne({ grievance: grievance._id });
    if (existing) {
      throw new AppError('Feedback has already been submitted for this complaint.', 409);
    }

    const feedback = await Feedback.create({
      grievance: grievance._id,
      citizen: req.user._id,
      rating: Number(rating),
      timelinessRating: Number(timelinessRating),
      communicationRating: Number(communicationRating),
      resolvedSatisfactorily: Boolean(resolvedSatisfactorily),
      comment: String(comment).trim(),
    });

    grievance.history.push({
      action: 'Citizen Feedback Submitted',
      status: grievance.status,
      remarks: `Rating: ${rating}/5 (${resolvedSatisfactorily ? 'Satisfied' : 'Unsatisfied'}). ${comment}`,
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByRole: req.user.role,
      timestamp: new Date(),
    });
    await grievance.save();

    if (grievance.assignedOfficer) {
      await createNotification({
        recipient: grievance.assignedOfficer,
        type: 'FEEDBACK',
        title: `Citizen Feedback Received: ${grievance.ticketId}`,
        message: `Citizen rated resolution ${rating}/5.`,
        grievance: grievance._id,
        severity: Number(rating) <= 2 ? 'warning' : 'success',
      });
    }

    res.status(201).json({
      success: true,
      message: 'Thank you for your feedback!',
      feedback,
    });
  } catch (err) {
    next(err);
  }
}

async function getCitizenDashboard(req, res, next) {
  try {
    const citizenId = req.user._id;
    const [
      total,
      openCount,
      inProgressCount,
      resolvedCount,
      breachedCount,
      recentGrievances,
    ] = await Promise.all([
      Grievance.countDocuments({ citizen: citizenId }),
      Grievance.countDocuments({
        citizen: citizenId,
        status: { $in: ['Open', 'Assigned', 'Reopened'] },
      }),
      Grievance.countDocuments({
        citizen: citizenId,
        status: { $in: ['In Progress', 'On Hold', 'Escalated'] },
      }),
      Grievance.countDocuments({ citizen: citizenId, status: 'Resolved' }),
      Grievance.countDocuments({ citizen: citizenId, slaBreached: true }),
      Grievance.find({ citizen: citizenId })
        .populate('department', 'name code')
        .populate('assignedOfficer', 'name designation')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    res.json({
      success: true,
      stats: {
        total,
        openCount,
        inProgressCount,
        resolvedCount,
        breachedCount,
      },
      recentGrievances,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createGrievance,
  checkDuplicatePreview,
  listGrievances,
  getGrievanceById,
  reopenGrievance,
  submitFeedback,
  getCitizenDashboard,
};

