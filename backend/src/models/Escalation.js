const mongoose = require('mongoose');

const escalationRemarkSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    addedByName: { type: String, default: 'System' },
    addedByRole: { type: String, default: 'system' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const escalationSchema = new mongoose.Schema(
  {
    grievance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Grievance',
      required: true,
      index: true,
    },
    ticketId: {
      type: String,
      required: true,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    triggerRule: {
      type: String,
      enum: [
        'AT_RISK_50',
        'HIGH_RISK_75',
        'URGENT_90',
        'SLA_BREACHED',
        'REPEAT_COMPLAINT',
        'MANUAL_ADMIN',
      ],
      required: true,
    },
    level: {
      type: String,
      enum: [
        'At-Risk Monitoring',
        'Supervisor Review',
        'Urgent Admin Intervention',
        'SLA Breach Escalation',
        'Systemic Investigation',
      ],
      required: true,
    },
    riskScoreAtTrigger: {
      type: Number,
      default: 0,
    },
    reason: {
      type: String,
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['Open', 'Acknowledged', 'In Progress', 'Resolved', 'Closed'],
      default: 'Open',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    remarks: [escalationRemarkSchema],
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionNotes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate active escalations for the exact same condition on a grievance
escalationSchema.index(
  { grievance: 1, triggerRule: 1, isActive: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

module.exports = mongoose.model('Escalation', escalationSchema);

