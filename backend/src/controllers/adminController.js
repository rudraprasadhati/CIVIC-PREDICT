const mongoose = require('mongoose');
const Grievance = require('../models/Grievance');
const Department = require('../models/Department');
const User = require('../models/User');
const SLAConfiguration = require('../models/SLAConfiguration');
const Prediction = require('../models/Prediction');
const Escalation = require('../models/Escalation');
const Feedback = require('../models/Feedback');
const { AppError } = require('../middleware/errorHandler');
const {
  computeGrievanceRisk,
  recalculateActiveGrievancesForDepartment,
  MODEL_LABEL,
} = require('../services/predictionEngine');
const {
  createIdempotentEscalation,
  evaluateEscalationRules,
  runScheduledSlaAndRiskSweep,
} = require('../services/escalationEngine');
const { createNotification, notifyDepartmentSupervisors } = require('../services/notificationService');

function buildDateFilter(days) {
  const d = parseInt(days, 10);
  if (!d || Number.isNaN(d) || d <= 0) return null;
  return new Date(Date.now() - d * 24 * 60 * 60 * 1000);
}

async function getCommandCenterStats(req, res, next) {
  try {
    const { department, ward, category, days } = req.query;
    const match = {};

    if (department && mongoose.Types.ObjectId.isValid(department)) {
      match.department = new mongoose.Types.ObjectId(department);
    }
    if (ward) match.ward = ward;
    if (category) match.category = category;
    const fromDate = buildDateFilter(days);
    if (fromDate) match.createdAt = { $gte: fromDate };

    const activeStatuses = ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'];

    const [
      totalComplaints,
      pendingComplaints,
      resolvedComplaints,
      breachedComplaints,
      highRiskComplaints,
      avgResolutionAgg,
      volumeOverTime,
      departmentStatsAgg,
      categoryDistribution,
      riskDistribution,
      topRecurringLocations,
      criticalComplaints,
      recentEscalations,
      recentComplaints,
      departmentsList,
      reassignmentRequestsCount,
    ] = await Promise.all([
      Grievance.countDocuments(match),
      Grievance.countDocuments({ ...match, status: { $in: activeStatuses } }),
      Grievance.countDocuments({ ...match, status: 'Resolved' }),
      Grievance.countDocuments({ ...match, slaBreached: true }),
      Grievance.countDocuments({
        ...match,
        status: { $in: activeStatuses },
        riskScore: { $gte: 50 },
      }),
      Grievance.aggregate([
        { $match: { ...match, status: 'Resolved', resolvedAt: { $ne: null } } },
        {
          $project: {
            resolutionHours: {
              $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000],
            },
          },
        },
        { $group: { _id: null, avgHours: { $avg: '$resolutionHours' } } },
      ]),
      // Volume & resolutions over time (by day)
      Grievance.aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: '$createdAt',
                timezone: 'Asia/Kolkata',
              },
            },
            submitted: { $sum: 1 },
            resolved: {
              $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
            },
            breached: {
              $sum: { $cond: ['$slaBreached', 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 30 },
      ]),
      // Department-wise performance & workload
      Grievance.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$department',
            total: { $sum: 1 },
            active: {
              $sum: { $cond: [{ $in: ['$status', activeStatuses] }, 1, 0] },
            },
            resolved: {
              $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
            },
            breached: { $sum: { $cond: ['$slaBreached', 1, 0] } },
            highRisk: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $in: ['$status', activeStatuses] },
                      { $gte: ['$riskScore', 50] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      // Category distribution
      Grievance.aggregate([
        { $match: match },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      // Risk category distribution (active tickets)
      Grievance.aggregate([
        { $match: { ...match, status: { $in: activeStatuses } } },
        { $group: { _id: '$riskCategory', count: { $sum: 1 } } },
      ]),
      // Top recurring locations
      Grievance.aggregate([
        { $match: match },
        {
          $group: {
            _id: { ward: '$ward', location: '$location', category: '$category' },
            count: { $sum: 1 },
            avgRisk: { $avg: '$riskScore' },
            breachedCount: { $sum: { $cond: ['$slaBreached', 1, 0] } },
          },
        },
        { $sort: { count: -1, avgRisk: -1 } },
        { $limit: 6 },
      ]),
      // Critical complaints requiring intervention
      Grievance.find({
        ...match,
        status: { $in: activeStatuses },
        $or: [{ riskScore: { $gte: 75 } }, { slaBreached: true }],
      })
        .populate('department', 'name code')
        .populate('assignedOfficer', 'name')
        .sort({ riskScore: -1, slaDeadline: 1 })
        .limit(8)
        .lean(),
      // Recent escalations
      Escalation.find(department ? { department } : {})
        .populate('grievance', 'ticketId category ward status riskScore')
        .populate('department', 'name code')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      // Recently submitted complaints
      Grievance.find(match)
        .populate('citizen', 'name')
        .populate('department', 'name code')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Department.find({ isActive: true }).lean(),
      Grievance.countDocuments({ ...match, 'reassignmentRequest.status': 'Pending' }),
    ]);

    const deptMap = new Map(departmentsList.map((d) => [String(d._id), d]));
    const departmentBreakdown = departmentStatsAgg
      .map((item) => {
        const dept = deptMap.get(String(item._id));
        if (!dept) return null;
        const slaCompliance =
          item.total > 0
            ? +(((item.total - item.breached) / item.total) * 100).toFixed(1)
            : 100;
        const utilization = Math.round(
          (item.active / (dept.activeWorkloadCapacity || 25)) * 100
        );
        return {
          departmentId: dept._id,
          name: dept.name,
          code: dept.code,
          total: item.total,
          active: item.active,
          resolved: item.resolved,
          breached: item.breached,
          highRisk: item.highRisk,
          slaCompliance,
          capacity: dept.activeWorkloadCapacity || 25,
          utilization,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.total - a.total);

    const breachRate =
      totalComplaints > 0
        ? +((breachedComplaints / totalComplaints) * 100).toFixed(1)
        : 0;
    const avgResolutionHours = avgResolutionAgg[0]?.avgHours
      ? +avgResolutionAgg[0].avgHours.toFixed(1)
      : 0;

    // Ensure all 4 risk buckets appear cleanly
    const riskBucketMap = new Map(riskDistribution.map((r) => [r._id, r.count]));
    const normalizedRiskDist = ['Low', 'Medium', 'High', 'Critical'].map((level) => ({
      name: level,
      count: riskBucketMap.get(level) || 0,
    }));

    res.json({
      success: true,
      kpis: {
        totalComplaints,
        pendingComplaints,
        resolvedComplaints,
        breachedComplaints,
        breachRate,
        highRiskComplaints,
        avgResolutionHours,
        reassignmentRequestsCount,
      },
      charts: {
        volumeOverTime: volumeOverTime.map((v) => ({
          date: v._id,
          submitted: v.submitted,
          resolved: v.resolved,
          breached: v.breached,
        })),
        departmentBreakdown,
        categoryDistribution: categoryDistribution.map((c) => ({
          name: c._id,
          count: c.count,
        })),
        riskDistribution: normalizedRiskDist,
      },
      panels: {
        criticalComplaints,
        recentEscalations,
        topRecurringLocations: topRecurringLocations.map((loc) => ({
          ward: loc._id.ward,
          location: loc._id.location,
          category: loc._id.category,
          count: loc.count,
          avgRisk: Math.round(loc.avgRisk || 0),
          breachedCount: loc.breachedCount,
        })),
        recentComplaints,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function assignOrReassignGrievance(req, res, next) {
  try {
    const { departmentId, officerId, remarks = '' } = req.body;
    const grievance = await Grievance.findById(req.params.id);
    if (!grievance) {
      throw new AppError('Grievance not found.', 404);
    }

    let dept = null;
    if (departmentId) {
      dept = await Department.findById(departmentId);
      if (!dept) throw new AppError('Selected department does not exist.', 404);
      grievance.department = dept._id;
    }

    let officer = null;
    if (officerId) {
      officer = await User.findOne({ _id: officerId, role: 'officer', isActive: true });
      if (!officer) throw new AppError('Selected active officer not found.', 404);
      grievance.assignedOfficer = officer._id;
      if (!departmentId && officer.department) {
        grievance.department = officer.department;
      }
    }

    if (grievance.status === 'Open' || grievance.status === 'Reopened') {
      grievance.status = 'Assigned';
    }
    grievance.acceptedByOfficer = false;

    if (grievance.reassignmentRequest?.status === 'Pending') {
      grievance.reassignmentRequest.status = 'Approved';
      grievance.reassignmentRequest.reviewedBy = req.user._id;
      grievance.reassignmentRequest.reviewedAt = new Date();
    }

    grievance.history.push({
      action: 'Admin Assignment / Reassignment',
      status: grievance.status,
      remarks:
        String(remarks).trim() ||
        `Assigned to ${dept ? dept.name : 'department'}${officer ? ` / Officer ${officer.name}` : ''}.`,
      performedBy: req.user._id,
      performedByName: req.user.name,
      performedByRole: req.user.role,
      timestamp: new Date(),
    });

    await computeGrievanceRisk(grievance, { triggerEvent: 'admin_reassignment' });
    await grievance.save();
    await evaluateEscalationRules(grievance);

    if (officer) {
      await createNotification({
        recipient: officer._id,
        type: 'ASSIGNED',
        title: `Ticket Assigned by Admin: ${grievance.ticketId}`,
        message: `${grievance.category} in ${grievance.ward} assigned to you (Risk ${grievance.riskScore}/100).`,
        grievance: grievance._id,
        severity: grievance.riskScore >= 75 ? 'critical' : 'info',
      });
    }

    await createNotification({
      recipient: grievance.citizen,
      type: 'ASSIGNED',
      title: `Grievance Routed: ${grievance.ticketId}`,
      message: `Your complaint has been assigned${officer ? ` to Officer ${officer.name}` : ''}.`,
      grievance: grievance._id,
      severity: 'info',
    });

    const populated = await Grievance.findById(grievance._id)
      .populate('citizen', 'name email ward')
      .populate('department', 'name code')
      .populate('assignedOfficer', 'name email designation');

    res.json({
      success: true,
      message: `Grievance ${grievance.ticketId} reassigned successfully.`,
      grievance: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function getPredictiveIntelligence(req, res, next) {
  try {
    const { riskCategory, department } = req.query;
    const filter = {
      status: { $in: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
    };
    if (riskCategory) filter.riskCategory = riskCategory;
    if (department) filter.department = department;

    const [atRiskGrievances, recentPredictions, globalPolicy, riskCounts] = await Promise.all([
      Grievance.find(filter)
        .populate('department', 'name code')
        .populate('assignedOfficer', 'name designation')
        .populate('latestPrediction')
        .sort({ riskScore: -1, slaDeadline: 1 })
        .limit(40)
        .lean(),
      Prediction.find()
        .populate('grievance', 'ticketId category ward status')
        .sort({ calculatedAt: -1 })
        .limit(25)
        .lean(),
      SLAConfiguration.findOne({ category: 'GLOBAL_POLICY' }).lean(),
      Grievance.aggregate([
        {
          $match: {
            status: { $in: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
          },
        },
        { $group: { _id: '$riskCategory', count: { $sum: 1 }, avgScore: { $avg: '$riskScore' } } },
      ]),
    ]);

    res.json({
      success: true,
      modelInfo: {
        label: MODEL_LABEL,
        disclaimer:
          'CivicPredict uses a transparent, deterministic heuristic risk estimator with configurable weights—not a statistically validated ML probability model.',
        weights: globalPolicy?.predictionWeights || null,
        thresholds: globalPolicy?.escalationThresholds || null,
      },
      summary: riskCounts,
      atRiskGrievances,
      recentPredictions,
    });
  } catch (err) {
    next(err);
  }
}

async function recalculateSingleGrievance(req, res, next) {
  try {
    const grievance = await Grievance.findById(req.params.id);
    if (!grievance) {
      throw new AppError('Grievance not found.', 404);
    }
    const result = await computeGrievanceRisk(grievance, { triggerEvent: 'manual_recalc' });
    await grievance.save();
    await evaluateEscalationRules(grievance);

    res.json({
      success: true,
      message: `Risk recalculated for ${grievance.ticketId}: ${result.riskScore}/100 (${result.riskCategory}).`,
      prediction: result.predictionDoc,
      grievance,
    });
  } catch (err) {
    next(err);
  }
}

async function listEscalations(req, res, next) {
  try {
    const { status, triggerRule, department, activeOnly } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (triggerRule) filter.triggerRule = triggerRule;
    if (department) filter.department = department;
    if (activeOnly === 'true') filter.isActive = true;

    const escalations = await Escalation.find(filter)
      .populate(
        'grievance',
        'ticketId title category severity ward location status riskScore riskCategory slaDeadline slaBreached'
      )
      .populate('department', 'name code')
      .populate('assignedTo', 'name email designation')
      .populate('resolvedBy', 'name')
      .sort({ isActive: -1, riskScoreAtTrigger: -1, createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      success: true,
      escalations,
    });
  } catch (err) {
    next(err);
  }
}

async function createManualEscalation(req, res, next) {
  try {
    const { grievanceId, reason, assignedTo } = req.body;
    const grievance = await Grievance.findById(grievanceId);
    if (!grievance) throw new AppError('Grievance not found.', 404);

    if (!reason || String(reason).trim().length < 5) {
      throw new AppError('Escalation reason is required.', 400);
    }

    const { escalation, created } = await createIdempotentEscalation({
      grievance,
      triggerRule: 'MANUAL_ADMIN',
      level: 'Urgent Admin Intervention',
      reason: String(reason).trim(),
      assignedTo: assignedTo || grievance.assignedOfficer || null,
    });

    if (grievance.status !== 'Resolved' && grievance.status !== 'Escalated') {
      grievance.status = 'Escalated';
      grievance.history.push({
        action: 'Manually Escalated by Admin',
        status: 'Escalated',
        remarks: String(reason).trim(),
        performedBy: req.user._id,
        performedByName: req.user.name,
        performedByRole: req.user.role,
        timestamp: new Date(),
      });
      await grievance.save();
    }

    if (created && grievance.department) {
      await notifyDepartmentSupervisors(grievance.department, {
        type: 'ESCALATION',
        title: `Manual Admin Escalation: ${grievance.ticketId}`,
        message: String(reason).trim(),
        grievance: grievance._id,
        escalation: escalation._id,
        severity: 'critical',
      });
    }

    res.status(created ? 201 : 200).json({
      success: true,
      message: created
        ? 'Escalation created and supervisors notified.'
        : 'An active manual escalation already exists for this grievance.',
      escalation,
    });
  } catch (err) {
    next(err);
  }
}

async function updateEscalationStatus(req, res, next) {
  try {
    const { status, remark, assignedTo } = req.body;
    const escalation = await Escalation.findById(req.params.id);
    if (!escalation) throw new AppError('Escalation not found.', 404);

    if (assignedTo !== undefined) {
      escalation.assignedTo = assignedTo || null;
    }

    if (status) {
      escalation.status = status;
      if (status === 'Resolved' || status === 'Closed') {
        escalation.isActive = false;
        escalation.resolvedBy = req.user._id;
        escalation.resolvedAt = new Date();
        if (remark) escalation.resolutionNotes = String(remark).trim();
      } else {
        escalation.isActive = true;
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

    const populated = await Escalation.findById(escalation._id)
      .populate('grievance', 'ticketId category ward status riskScore')
      .populate('department', 'name code')
      .populate('assignedTo', 'name email');

    res.json({
      success: true,
      message: 'Escalation updated successfully.',
      escalation: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function runEscalationSweep(req, res, next) {
  try {
    const summary = await runScheduledSlaAndRiskSweep({ triggerEvent: 'admin_manual_sweep' });
    res.json({
      success: true,
      message: `Sweep complete: scanned ${summary.scanned} active grievances, ${summary.newlyBreached} newly breached, ${summary.newEscalations} new escalations.`,
      summary,
    });
  } catch (err) {
    next(err);
  }
}

// Departments CRUD
async function listDepartments(req, res, next) {
  try {
    const departments = await Department.find()
      .populate('headOfficer', 'name email designation')
      .sort({ name: 1 })
      .lean();

    const [officerCounts, activeTicketCounts] = await Promise.all([
      User.aggregate([
        { $match: { role: 'officer', isActive: true } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
      ]),
      Grievance.aggregate([
        {
          $match: {
            status: { $in: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
          },
        },
        { $group: { _id: '$department', count: { $sum: 1 } } },
      ]),
    ]);

    const offMap = new Map(officerCounts.map((o) => [String(o._id), o.count]));
    const ticketMap = new Map(activeTicketCounts.map((t) => [String(t._id), t.count]));

    const enriched = departments.map((d) => ({
      ...d,
      officerCount: offMap.get(String(d._id)) || 0,
      activeTickets: ticketMap.get(String(d._id)) || 0,
    }));

    res.json({
      success: true,
      departments: enriched,
    });
  } catch (err) {
    next(err);
  }
}

async function createDepartment(req, res, next) {
  try {
    const {
      name,
      code,
      description,
      categories,
      contactEmail,
      contactPhone,
      historicalAvgResolutionHours,
      historicalBreachRate,
      activeWorkloadCapacity,
    } = req.body;

    if (!name || !code) {
      throw new AppError('Department name and code are required.', 400);
    }

    const dept = await Department.create({
      name: String(name).trim(),
      code: String(code).trim().toUpperCase(),
      description: description || '',
      categories: Array.isArray(categories) ? categories : [],
      contactEmail: contactEmail || '',
      contactPhone: contactPhone || '',
      historicalAvgResolutionHours: Number(historicalAvgResolutionHours) || 40,
      historicalBreachRate: Number(historicalBreachRate) || 15,
      activeWorkloadCapacity: Number(activeWorkloadCapacity) || 25,
    });

    res.status(201).json({
      success: true,
      message: `Department ${dept.name} created.`,
      department: dept,
    });
  } catch (err) {
    next(err);
  }
}

async function updateDepartment(req, res, next) {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) throw new AppError('Department not found.', 404);

    const updatable = [
      'name',
      'code',
      'description',
      'categories',
      'headOfficer',
      'contactEmail',
      'contactPhone',
      'historicalAvgResolutionHours',
      'historicalBreachRate',
      'activeWorkloadCapacity',
      'isActive',
    ];

    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        dept[field] = req.body[field];
      }
    }

    await dept.save();
    await recalculateActiveGrievancesForDepartment(dept._id, 'department_updated');

    res.json({
      success: true,
      message: `Department ${dept.name} updated.`,
      department: dept,
    });
  } catch (err) {
    next(err);
  }
}

// Officers CRUD
async function listOfficers(req, res, next) {
  try {
    const officers = await User.find({ role: 'officer' })
      .populate('department', 'name code')
      .sort({ createdAt: -1 })
      .lean();

    const workloadAgg = await Grievance.aggregate([
      {
        $match: {
          assignedOfficer: { $ne: null },
        },
      },
      {
        $group: {
          _id: '$assignedOfficer',
          totalAssigned: { $sum: 1 },
          activeCount: {
            $sum: {
              $cond: [
                { $in: ['$status', ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened']] },
                1,
                0,
              ],
            },
          },
          resolvedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
          },
          breachedCount: {
            $sum: { $cond: ['$slaBreached', 1, 0] },
          },
        },
      },
    ]);

    const workMap = new Map(workloadAgg.map((w) => [String(w._id), w]));

    const enriched = officers.map((off) => ({
      ...off,
      workload: workMap.get(String(off._id)) || {
        totalAssigned: 0,
        activeCount: 0,
        resolvedCount: 0,
        breachedCount: 0,
      },
    }));

    res.json({
      success: true,
      officers: enriched,
    });
  } catch (err) {
    next(err);
  }
}

async function createOfficer(req, res, next) {
  try {
    const { name, email, password, phone, department, designation, employeeId, ward } = req.body;
    if (!name || !email || !password || !department) {
      throw new AppError('Name, email, password, and department are required.', 400);
    }

    const deptExists = await Department.findById(department);
    if (!deptExists) throw new AppError('Department not found.', 404);

    const officer = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      password,
      phone: phone || '',
      role: 'officer',
      department,
      designation: designation || 'Municipal Nodal Officer',
      employeeId: employeeId || `BMC-OFF-${Math.floor(1000 + Math.random() * 9000)}`,
      ward: ward || 'Ward 12 - Saheed Nagar',
    });

    const safe = await User.findById(officer._id).populate('department', 'name code');

    res.status(201).json({
      success: true,
      message: `Officer ${officer.name} created and assigned to ${deptExists.name}.`,
      officer: safe,
    });
  } catch (err) {
    next(err);
  }
}

async function updateOfficer(req, res, next) {
  try {
    const officer = await User.findOne({ _id: req.params.id, role: 'officer' });
    if (!officer) throw new AppError('Officer not found.', 404);

    const fields = ['name', 'phone', 'department', 'designation', 'employeeId', 'ward', 'isActive'];
    for (const f of fields) {
      if (req.body[f] !== undefined) officer[f] = req.body[f];
    }

    await officer.save();
    const populated = await User.findById(officer._id).populate('department', 'name code');

    res.json({
      success: true,
      message: `Officer ${officer.name} updated.`,
      officer: populated,
    });
  } catch (err) {
    next(err);
  }
}

// SLA & Threshold Configuration
async function getSlaConfigurations(req, res, next) {
  try {
    const configs = await SLAConfiguration.find()
      .populate('department', 'name code')
      .sort({ configType: -1, category: 1 })
      .lean();

    const globalPolicy = configs.find((c) => c.category === 'GLOBAL_POLICY') || null;
    const categoryConfigs = configs.filter((c) => c.configType === 'category');

    res.json({
      success: true,
      globalPolicy,
      categoryConfigs,
    });
  } catch (err) {
    next(err);
  }
}

async function updateCategorySla(req, res, next) {
  try {
    const configDoc = await SLAConfiguration.findById(req.params.id);
    if (!configDoc || configDoc.configType !== 'category') {
      throw new AppError('Category SLA configuration not found.', 404);
    }

    const { defaultSlaHours, severityMultipliers, historicalAvgResolutionHours, department } =
      req.body;

    if (defaultSlaHours !== undefined) configDoc.defaultSlaHours = Number(defaultSlaHours);
    if (severityMultipliers) {
      configDoc.severityMultipliers = {
        ...configDoc.severityMultipliers,
        ...severityMultipliers,
      };
    }
    if (historicalAvgResolutionHours !== undefined) {
      configDoc.historicalAvgResolutionHours = Number(historicalAvgResolutionHours);
    }
    if (department !== undefined) configDoc.department = department;
    configDoc.updatedBy = req.user._id;

    await configDoc.save();

    res.json({
      success: true,
      message: `SLA configuration updated for ${configDoc.category}.`,
      config: configDoc,
    });
  } catch (err) {
    next(err);
  }
}

async function updateGlobalPolicy(req, res, next) {
  try {
    const { predictionWeights, escalationThresholds } = req.body;
    let globalPolicy = await SLAConfiguration.findOne({ category: 'GLOBAL_POLICY' });
    if (!globalPolicy) {
      globalPolicy = new SLAConfiguration({
        configType: 'global',
        category: 'GLOBAL_POLICY',
      });
    }

    if (predictionWeights) {
      globalPolicy.predictionWeights = {
        ...globalPolicy.predictionWeights.toObject?.() || globalPolicy.predictionWeights,
        ...predictionWeights,
      };
    }
    if (escalationThresholds) {
      globalPolicy.escalationThresholds = {
        ...globalPolicy.escalationThresholds.toObject?.() || globalPolicy.escalationThresholds,
        ...escalationThresholds,
      };
    }
    globalPolicy.updatedBy = req.user._id;
    await globalPolicy.save();

    // Trigger recalculation sweep with new policy
    const sweep = await runScheduledSlaAndRiskSweep({ triggerEvent: 'policy_updated' });

    res.json({
      success: true,
      message: 'Global prediction weights & escalation thresholds updated and applied.',
      globalPolicy,
      sweep,
    });
  } catch (err) {
    next(err);
  }
}

// Geographic Intelligence
async function getGeographicIntelligence(req, res, next) {
  try {
    const { department, category, status, riskCategory } = req.query;
    const filter = {};
    if (department) filter.department = department;
    if (category) filter.category = category;
    if (riskCategory) filter.riskCategory = riskCategory;
    if (status === 'Breached') filter.slaBreached = true;
    else if (status) filter.status = status;

    const [markers, wardDensity] = await Promise.all([
      Grievance.find(filter)
        .select(
          'ticketId title category severity ward location coordinates status riskScore riskCategory slaDeadline slaBreached department assignedOfficer createdAt'
        )
        .populate('department', 'name code')
        .populate('assignedOfficer', 'name')
        .sort({ riskScore: -1 })
        .limit(200)
        .lean(),
      Grievance.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$ward',
            total: { $sum: 1 },
            active: {
              $sum: {
                $cond: [
                  { $in: ['$status', ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened']] },
                  1,
                  0,
                ],
              },
            },
            criticalOrHigh: {
              $sum: { $cond: [{ $gte: ['$riskScore', 50] }, 1, 0] },
            },
            breached: { $sum: { $cond: ['$slaBreached', 1, 0] } },
            avgRisk: { $avg: '$riskScore' },
            lat: { $avg: '$coordinates.lat' },
            lng: { $avg: '$coordinates.lng' },
          },
        },
        { $sort: { total: -1 } },
      ]),
    ]);

    res.json({
      success: true,
      disclaimer:
        'Synthetic Bhubaneswar ward locations and coordinates for demonstration purposes; not live BMC GIS feeds.',
      markers,
      wardHotspots: wardDensity.map((w) => ({
        ward: w._id,
        total: w.total,
        active: w.active,
        criticalOrHigh: w.criticalOrHigh,
        breached: w.breached,
        avgRisk: Math.round(w.avgRisk || 0),
        lat: w.lat,
        lng: w.lng,
      })),
    });
  } catch (err) {
    next(err);
  }
}

// Feedback & Reports summary
async function getAnalyticsReports(req, res, next) {
  try {
    const [feedbackSummary, recentFeedback, slaByCategory] = await Promise.all([
      Feedback.aggregate([
        {
          $group: {
            _id: null,
            totalResponses: { $sum: 1 },
            avgRating: { $avg: '$rating' },
            avgTimeliness: { $avg: '$timelinessRating' },
            avgCommunication: { $avg: '$communicationRating' },
            satisfiedCount: {
              $sum: { $cond: ['$resolvedSatisfactorily', 1, 0] },
            },
          },
        },
      ]),
      Feedback.find()
        .populate('grievance', 'ticketId category ward department')
        .populate('citizen', 'name')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      Grievance.aggregate([
        {
          $group: {
            _id: '$category',
            total: { $sum: 1 },
            resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
            breached: { $sum: { $cond: ['$slaBreached', 1, 0] } },
            avgRisk: { $avg: '$riskScore' },
          },
        },
        { $sort: { total: -1 } },
      ]),
    ]);

    res.json({
      success: true,
      feedbackStats: feedbackSummary[0] || {
        totalResponses: 0,
        avgRating: 0,
        avgTimeliness: 0,
        avgCommunication: 0,
        satisfiedCount: 0,
      },
      recentFeedback,
      slaByCategory,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getCommandCenterStats,
  assignOrReassignGrievance,
  getPredictiveIntelligence,
  recalculateSingleGrievance,
  listEscalations,
  createManualEscalation,
  updateEscalationStatus,
  runEscalationSweep,
  listDepartments,
  createDepartment,
  updateDepartment,
  listOfficers,
  createOfficer,
  updateOfficer,
  getSlaConfigurations,
  updateCategorySla,
  updateGlobalPolicy,
  getGeographicIntelligence,
  getAnalyticsReports,
};

