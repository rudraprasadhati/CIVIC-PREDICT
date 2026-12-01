const express = require('express');
const router = express.Router();
const Grievance = require('../models/Grievance');
const Department = require('../models/Department');
const {
  COMPLAINT_CATEGORIES,
  SEVERITY_LEVELS,
  GRIEVANCE_STATUSES,
  BHUBANESWAR_WARDS,
} = require('../config/constants');
const { authenticate } = require('../middleware/auth');

router.get('/metadata', async (req, res, next) => {
  try {
    const departments = await Department.find({ isActive: true })
      .select('name code categories')
      .sort({ name: 1 })
      .lean();

    res.json({
      success: true,
      categories: COMPLAINT_CATEGORIES,
      severities: SEVERITY_LEVELS,
      statuses: GRIEVANCE_STATUSES,
      wards: BHUBANESWAR_WARDS,
      departments,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/landing-summary', async (req, res, next) => {
  try {
    const [total, resolved, activeHighRisk, deptCount] = await Promise.all([
      Grievance.countDocuments(),
      Grievance.countDocuments({ status: 'Resolved' }),
      Grievance.countDocuments({
        status: { $in: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
        riskScore: { $gte: 50 },
      }),
      Department.countDocuments({ isActive: true }),
    ]);

    res.json({
      success: true,
      summary: {
        totalGrievances: total,
        resolvedGrievances: resolved,
        proactivelyMonitored: activeHighRisk,
        activeDepartments: deptCount,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Allow authenticated officers/citizens to fetch active departments list for dropdowns (e.g. reassignment suggestion)
router.get('/departments-basic', authenticate, async (req, res, next) => {
  try {
    const departments = await Department.find({ isActive: true })
      .select('name code categories')
      .sort({ name: 1 })
      .lean();
    res.json({ success: true, departments });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

