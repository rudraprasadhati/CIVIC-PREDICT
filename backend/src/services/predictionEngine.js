const SLAConfiguration = require('../models/SLAConfiguration');
const Department = require('../models/Department');
const Grievance = require('../models/Grievance');
const Prediction = require('../models/Prediction');
const {
  DEFAULT_CATEGORY_SLA_HOURS,
  DEFAULT_PREDICTION_WEIGHTS,
  DEFAULT_ESCALATION_THRESHOLDS,
} = require('../config/constants');

const MODEL_LABEL = 'Heuristic Risk Estimator v1.0 (Non-ML)';

function clamp(val, min = 0, max = 100) {
  return Math.max(min, Math.min(max, val));
}

async function getEffectivePolicy(category) {
  const [globalDoc, categoryDoc] = await Promise.all([
    SLAConfiguration.findOne({ category: 'GLOBAL_POLICY' }).lean(),
    category ? SLAConfiguration.findOne({ category }).lean() : null,
  ]);

  const weights = {
    ...DEFAULT_PREDICTION_WEIGHTS,
    ...(globalDoc?.predictionWeights || {}),
  };
  const thresholds = {
    ...DEFAULT_ESCALATION_THRESHOLDS,
    ...(globalDoc?.escalationThresholds || {}),
  };

  return {
    weights,
    thresholds,
    categoryConfig: categoryDoc,
  };
}

function classifyRisk(score, thresholds = DEFAULT_ESCALATION_THRESHOLDS) {
  if (score >= (thresholds.supervisorEscalation ?? 75)) return 'Critical';
  if (score >= (thresholds.atRiskMonitoring ?? 50)) return 'High';
  if (score >= (thresholds.mediumRisk ?? 30)) return 'Medium';
  return 'Low';
}

function buildInterventionRecommendation(riskCategory, topFactor, grievance) {
  if (grievance.status === 'Resolved' || grievance.status === 'Rejected') {
    return 'No intervention required; ticket is closed/resolved.';
  }
  if (grievance.slaBreached) {
    return 'SLA deadline has elapsed. Immediately dispatch field team, notify Zonal Supervisor, and update citizen with revised ETA.';
  }
  if (riskCategory === 'Critical') {
    if (topFactor?.factor === 'departmentWorkload') {
      return 'Immediate workload rebalancing recommended: reassign ticket to an officer with spare capacity or deploy reserve municipal squad.';
    }
    if (topFactor?.factor === 'repeatIndicators') {
      return 'Systemic hotspot pattern detected. Trigger joint ward inspection and escalate to Engineering/Operations Head.';
    }
    return 'Critical breach probability (heuristic). Escalate to Department Supervisor for priority same-day field intervention.';
  }
  if (riskCategory === 'High') {
    if (!grievance.assignedOfficer) {
      return 'Assign a field officer immediately and lock inspection schedule within the next 4 hours.';
    }
    return 'Place under active supervisor monitoring; verify field crew dispatch before remaining SLA drops below 25%.';
  }
  if (riskCategory === 'Medium') {
    return 'Monitor progress against SLA milestones and ensure officer acknowledgement if still pending.';
  }
  return 'Standard SLA workflow; continue routine tracking.';
}

async function computeGrievanceRisk(grievance, options = {}) {
  const now = options.now ? new Date(options.now) : new Date();
  const triggerEvent = options.triggerEvent || 'recalculation';
  const persistPrediction = options.persistPrediction !== false;

  const { weights, thresholds, categoryConfig } = await getEffectivePolicy(grievance.category);

  // If already resolved or rejected, return 0 risk cleanly
  if (grievance.status === 'Resolved' || grievance.status === 'Rejected') {
    const zeroFactors = [
      {
        factor: 'remainingSla',
        label: 'Remaining SLA Time',
        weight: weights.remainingSlaWeight,
        rawScore: 0,
        weightedContribution: 0,
        detail: `Ticket is ${grievance.status}; SLA tracking completed.`,
      },
    ];
    const explanation = `Ticket ${grievance.ticketId} is ${grievance.status}. Heuristic breach risk is 0/100.`;
    const recommendedIntervention = 'No active intervention required.';

    let predictionDoc = null;
    if (persistPrediction) {
      predictionDoc = await Prediction.create({
        grievance: grievance._id,
        ticketId: grievance.ticketId,
        riskScore: 0,
        riskCategory: 'Low',
        contributingFactors: zeroFactors,
        explanation,
        recommendedIntervention,
        modelLabel: MODEL_LABEL,
        triggerEvent,
        calculatedAt: now,
      });
      grievance.riskScore = 0;
      grievance.riskCategory = 'Low';
      grievance.latestPrediction = predictionDoc._id;
      grievance.riskSummary = {
        explanation,
        recommendedIntervention,
        modelLabel: MODEL_LABEL,
      };
    }
    return {
      riskScore: 0,
      riskCategory: 'Low',
      contributingFactors: zeroFactors,
      explanation,
      recommendedIntervention,
      modelLabel: MODEL_LABEL,
      predictionDoc,
      thresholds,
    };
  }

  // 1. Remaining SLA Time (default 25%)
  const createdAt = new Date(grievance.createdAt || now);
  const slaDeadline = new Date(grievance.slaDeadline || now.getTime() + 48 * 3600 * 1000);
  const totalWindowMs = Math.max(3600 * 1000, slaDeadline.getTime() - createdAt.getTime());
  const remainingMs = slaDeadline.getTime() - now.getTime();
  const remainingHours = +(remainingMs / (3600 * 1000)).toFixed(1);

  let remainingSlaRaw = 0;
  let remainingDetail = '';
  if (remainingMs <= 0) {
    remainingSlaRaw = 100;
    remainingDetail = `SLA deadline passed ${Math.abs(remainingHours)} hrs ago.`;
  } else {
    const elapsedRatio = clamp(1 - remainingMs / totalWindowMs, 0, 1);
    remainingSlaRaw = Math.round(elapsedRatio * 90);
    if (remainingHours <= 2) remainingSlaRaw = Math.max(remainingSlaRaw, 95);
    else if (remainingHours <= 6) remainingSlaRaw = Math.max(remainingSlaRaw, 82);
    else if (remainingHours <= 12) remainingSlaRaw = Math.max(remainingSlaRaw, 65);
    if (!grievance.assignedOfficer && elapsedRatio > 0.25) {
      remainingSlaRaw = clamp(remainingSlaRaw + 10);
    }
    remainingDetail = `${remainingHours} hrs remaining out of ${grievance.slaDurationHours} hrs SLA (${Math.round(elapsedRatio * 100)}% elapsed).`;
  }

  // 2. Historical Category Resolution Time (default 20%)
  const resolvedSameCat = await Grievance.find({
    category: grievance.category,
    status: 'Resolved',
    resolvedAt: { $ne: null },
  })
    .select('createdAt resolvedAt')
    .sort({ resolvedAt: -1 })
    .limit(40)
    .lean();

  let categoryAvgHours =
    categoryConfig?.historicalAvgResolutionHours ||
    DEFAULT_CATEGORY_SLA_HOURS[grievance.category] * 0.8 ||
    36;
  let catSource = 'seeded baseline';

  if (resolvedSameCat.length >= 3) {
    const totalHrs = resolvedSameCat.reduce((acc, g) => {
      const hrs = Math.max(1, (new Date(g.resolvedAt) - new Date(g.createdAt)) / (3600 * 1000));
      return acc + hrs;
    }, 0);
    const liveAvg = totalHrs / resolvedSameCat.length;
    // Blend live average with seeded baseline safely
    categoryAvgHours = +(liveAvg * 0.7 + categoryAvgHours * 0.3).toFixed(1);
    catSource = `${resolvedSameCat.length} resolved tickets`;
  }

  const slaHours = grievance.slaDurationHours || 48;
  const catRatio = categoryAvgHours / slaHours;
  const historicalCategoryRaw = clamp(Math.round(catRatio * 68));
  const historicalCatDetail = `Category avg resolution is ${categoryAvgHours} hrs vs ${slaHours} hrs SLA (${catSource}).`;

  // 3. Department Workload (default 20%)
  let deptDoc = null;
  let activeDeptCount = 0;
  let deptCapacity = 25;
  if (grievance.department) {
    deptDoc = await Department.findById(grievance.department).lean();
    activeDeptCount = await Grievance.countDocuments({
      department: grievance.department,
      status: { $in: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
    });
    deptCapacity = deptDoc?.activeWorkloadCapacity || 25;
  }

  let workloadRaw = 45;
  let workloadDetail = 'Department not yet assigned; baseline queue risk applied.';
  if (deptDoc) {
    const loadRatio = activeDeptCount / deptCapacity;
    workloadRaw = clamp(Math.round(loadRatio * 75));
    if (!grievance.assignedOfficer) {
      workloadRaw = clamp(workloadRaw + 12);
    }
    workloadDetail = `${deptDoc.name} has ${activeDeptCount} active tickets against capacity ${deptCapacity} (${Math.round(loadRatio * 100)}% utilization)${!grievance.assignedOfficer ? '; awaiting officer assignment' : ''}.`;
  }

  // 4. Department Historical Breach Rate (default 15%)
  let deptBreachRate = deptDoc?.historicalBreachRate ?? 18;
  let breachSource = 'seeded dept baseline';
  if (grievance.department) {
    const [deptTotal, deptBreached] = await Promise.all([
      Grievance.countDocuments({ department: grievance.department }),
      Grievance.countDocuments({ department: grievance.department, slaBreached: true }),
    ]);
    if (deptTotal >= 5) {
      const liveRate = (deptBreached / deptTotal) * 100;
      deptBreachRate = +(liveRate * 0.65 + deptBreachRate * 0.35).toFixed(1);
      breachSource = `${deptBreached}/${deptTotal} dept tickets breached`;
    }
  }
  const historicalBreachRaw = clamp(Math.round(deptBreachRate * 2.1));
  const breachDetail = `Department historical breach rate estimated at ${deptBreachRate}% (${breachSource}).`;

  // 5. Complaint Severity (default 10%)
  const severityMap = {
    Low: 20,
    Medium: 45,
    High: 78,
    Critical: 100,
  };
  const severityRaw = severityMap[grievance.severity] ?? 45;
  const severityDetail = `Severity rated "${grievance.severity}".`;

  // 6. Repeat Complaint Indicators (default 10%)
  const repeatCount = grievance.repeatCount || 0;
  const reopenedCount = grievance.reopenedCount || 0;
  let repeatRaw = 10;
  if (repeatCount === 1) repeatRaw = 45;
  else if (repeatCount === 2) repeatRaw = 75;
  else if (repeatCount >= 3) repeatRaw = 95;
  if (reopenedCount > 0) {
    repeatRaw = clamp(repeatRaw + Math.min(35, reopenedCount * 20));
  }
  const repeatDetail =
    repeatCount > 0 || reopenedCount > 0
      ? `${repeatCount} similar/repeat complaint(s) nearby in 14 days; reopened ${reopenedCount} time(s).`
      : 'No duplicate cluster or prior reopening detected.';

  // Weighted aggregation (normalize safely if admin changed weights)
  const weightEntries = [
    {
      factor: 'remainingSla',
      label: 'Remaining SLA Time',
      weight: Number(weights.remainingSlaWeight ?? 25),
      rawScore: remainingSlaRaw,
      detail: remainingDetail,
    },
    {
      factor: 'historicalCategoryResolution',
      label: 'Historical Category Resolution Time',
      weight: Number(weights.historicalCategoryWeight ?? 20),
      rawScore: historicalCategoryRaw,
      detail: historicalCatDetail,
    },
    {
      factor: 'departmentWorkload',
      label: 'Department Workload',
      weight: Number(weights.departmentWorkloadWeight ?? 20),
      rawScore: workloadRaw,
      detail: workloadDetail,
    },
    {
      factor: 'departmentBreachRate',
      label: 'Department Historical Breach Rate',
      weight: Number(weights.historicalBreachRateWeight ?? 15),
      rawScore: historicalBreachRaw,
      detail: breachDetail,
    },
    {
      factor: 'severity',
      label: 'Complaint Severity',
      weight: Number(weights.severityWeight ?? 10),
      rawScore: severityRaw,
      detail: severityDetail,
    },
    {
      factor: 'repeatIndicators',
      label: 'Repeat Complaint Indicators',
      weight: Number(weights.repeatIndicatorWeight ?? 10),
      rawScore: repeatRaw,
      detail: repeatDetail,
    },
  ];

  const totalWeight = weightEntries.reduce((sum, f) => sum + f.weight, 0) || 100;

  let totalScore = 0;
  const contributingFactors = weightEntries.map((entry) => {
    const normalizedWeight = (entry.weight / totalWeight) * 100;
    const weightedContribution = +((entry.rawScore * normalizedWeight) / 100).toFixed(2);
    totalScore += weightedContribution;
    return {
      factor: entry.factor,
      label: entry.label,
      weight: entry.weight,
      rawScore: entry.rawScore,
      weightedContribution,
      detail: entry.detail,
    };
  });

  // If SLA is already breached, floor riskScore at 92
  let riskScore = clamp(Math.round(totalScore));
  if (remainingMs <= 0) {
    riskScore = Math.max(riskScore, 92);
  }

  const riskCategory = classifyRisk(riskScore, thresholds);

  const sortedDrivers = [...contributingFactors].sort(
    (a, b) => b.weightedContribution - a.weightedContribution
  );
  const topDrivers = sortedDrivers
    .slice(0, 2)
    .map((d) => `${d.label} (${d.rawScore}/100)`)
    .join(' and ');

  const explanation = `Heuristic risk score ${riskScore}/100 (${riskCategory}). Primary drivers: ${topDrivers}. ${sortedDrivers[0].detail} [Note: ${MODEL_LABEL} — deterministic weighted heuristic, not a statistically validated ML probability model.]`;

  const recommendedIntervention = buildInterventionRecommendation(
    riskCategory,
    sortedDrivers[0],
    grievance
  );

  let predictionDoc = null;
  if (persistPrediction) {
    predictionDoc = await Prediction.create({
      grievance: grievance._id,
      ticketId: grievance.ticketId,
      riskScore,
      riskCategory,
      contributingFactors,
      explanation,
      recommendedIntervention,
      modelLabel: MODEL_LABEL,
      triggerEvent,
      calculatedAt: now,
    });

    grievance.riskScore = riskScore;
    grievance.riskCategory = riskCategory;
    grievance.latestPrediction = predictionDoc._id;
    grievance.riskSummary = {
      explanation,
      recommendedIntervention,
      modelLabel: MODEL_LABEL,
    };
  }

  return {
    riskScore,
    riskCategory,
    contributingFactors,
    explanation,
    recommendedIntervention,
    modelLabel: MODEL_LABEL,
    predictionDoc,
    thresholds,
  };
}

async function recalculateActiveGrievancesForDepartment(departmentId, triggerEvent = 'workload_update') {
  if (!departmentId) return 0;
  const activeGrievances = await Grievance.find({
    department: departmentId,
    status: { $in: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
  }).limit(100);

  let updated = 0;
  for (const g of activeGrievances) {
    await computeGrievanceRisk(g, { triggerEvent });
    await g.save();
    updated += 1;
  }
  return updated;
}

module.exports = {
  MODEL_LABEL,
  getEffectivePolicy,
  classifyRisk,
  computeGrievanceRisk,
  recalculateActiveGrievancesForDepartment,
};

