const Grievance = require('../models/Grievance');
const Department = require('../models/Department');
const SLAConfiguration = require('../models/SLAConfiguration');
const User = require('../models/User');
const { DEFAULT_CATEGORY_SLA_HOURS, BHUBANESWAR_WARDS } = require('../config/constants');

async function generateTicketId() {
  const year = new Date().getFullYear();
  const prefix = `BMC-${year}-`;
  const latest = await Grievance.findOne({ ticketId: new RegExp(`^${prefix}`) })
    .sort({ ticketId: -1 })
    .select('ticketId')
    .lean();

  let nextNum = 1001;
  if (latest?.ticketId) {
    const parts = latest.ticketId.split('-');
    const parsed = parseInt(parts[2], 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }

  let candidate = `${prefix}${String(nextNum).padStart(6, '0')}`;
  // Ensure uniqueness in case of concurrent requests
  let exists = await Grievance.exists({ ticketId: candidate });
  while (exists) {
    nextNum += 1;
    candidate = `${prefix}${String(nextNum).padStart(6, '0')}`;
    exists = await Grievance.exists({ ticketId: candidate });
  }
  return candidate;
}

async function resolveDepartmentForCategory(category) {
  let dept = await Department.findOne({
    categories: category,
    isActive: true,
  });
  if (!dept) {
    dept = await Department.findOne({ isActive: true }).sort({ createdAt: 1 });
  }
  return dept;
}

async function calculateSlaForCategoryAndSeverity(category, severity, createdAt = new Date()) {
  const slaConfig = await SLAConfiguration.findOne({ category }).lean();
  const baseHours = slaConfig?.defaultSlaHours || DEFAULT_CATEGORY_SLA_HOURS[category] || 48;
  const multiplier = slaConfig?.severityMultipliers?.[severity] ?? 1.0;
  const slaDurationHours = Math.max(4, Math.round(baseHours * multiplier));
  const slaDeadline = new Date(new Date(createdAt).getTime() + slaDurationHours * 3600 * 1000);
  return { slaDurationHours, slaDeadline };
}

async function selectLeastLoadedOfficer(departmentId) {
  if (!departmentId) return null;
  const officers = await User.find({
    role: 'officer',
    department: departmentId,
    isActive: true,
  }).lean();

  if (!officers.length) return null;

  const activeCounts = await Grievance.aggregate([
    {
      $match: {
        assignedOfficer: { $in: officers.map((o) => o._id) },
        status: { $in: ['Assigned', 'In Progress', 'On Hold', 'Escalated', 'Reopened'] },
      },
    },
    { $group: { _id: '$assignedOfficer', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(activeCounts.map((c) => [String(c._id), c.count]));
  officers.sort((a, b) => (countMap.get(String(a._id)) || 0) - (countMap.get(String(b._id)) || 0));
  return officers[0];
}

function resolveCoordinates(ward, providedLat, providedLng) {
  const lat = Number(providedLat);
  const lng = Number(providedLng);
  if (!Number.isNaN(lat) && !Number.isNaN(lng) && lat !== 0 && lng !== 0) {
    return { lat, lng };
  }
  const wardInfo = BHUBANESWAR_WARDS.find((w) => w.ward === ward);
  if (wardInfo) {
    // Small deterministic-style offset so markers in the same ward don't stack identically
    const jitterLat = (Math.random() - 0.5) * 0.006;
    const jitterLng = (Math.random() - 0.5) * 0.006;
    return {
      lat: +(wardInfo.lat + jitterLat).toFixed(5),
      lng: +(wardInfo.lng + jitterLng).toFixed(5),
    };
  }
  return { lat: 20.2961, lng: 85.8245 };
}

module.exports = {
  generateTicketId,
  resolveDepartmentForCategory,
  calculateSlaForCategoryAndSeverity,
  selectLeastLoadedOfficer,
  resolveCoordinates,
};

