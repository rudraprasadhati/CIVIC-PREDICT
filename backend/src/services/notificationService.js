const Notification = require('../models/Notification');
const User = require('../models/User');

async function createNotification({
  recipient,
  type = 'SYSTEM',
  title,
  message,
  grievance = null,
  escalation = null,
  severity = 'info',
}) {
  if (!recipient) return null;
  try {
    return await Notification.create({
      recipient,
      type,
      title,
      message,
      grievance,
      escalation,
      severity,
    });
  } catch (err) {
    console.error('[NotificationService] Failed to create notification:', err.message);
    return null;
  }
}

async function notifyAdmins(payload) {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  if (!admins.length) return [];
  const docs = admins.map((admin) => ({
    recipient: admin._id,
    type: payload.type || 'SYSTEM',
    title: payload.title,
    message: payload.message,
    grievance: payload.grievance || null,
    escalation: payload.escalation || null,
    severity: payload.severity || 'info',
  }));
  return Notification.insertMany(docs, { ordered: false });
}

async function notifyDepartmentSupervisors(departmentId, payload) {
  if (!departmentId) return [];
  const officers = await User.find({
    role: 'officer',
    department: departmentId,
    isActive: true,
  }).select('_id');
  if (!officers.length) return [];
  const docs = officers.map((off) => ({
    recipient: off._id,
    type: payload.type || 'SYSTEM',
    title: payload.title,
    message: payload.message,
    grievance: payload.grievance || null,
    escalation: payload.escalation || null,
    severity: payload.severity || 'warning',
  }));
  return Notification.insertMany(docs, { ordered: false });
}

module.exports = {
  createNotification,
  notifyAdmins,
  notifyDepartmentSupervisors,
};

