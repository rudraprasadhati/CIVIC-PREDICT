const mongoose = require('mongoose');
const {
  COMPLAINT_CATEGORIES,
  SEVERITY_LEVELS,
  GRIEVANCE_STATUSES,
  RISK_CATEGORIES,
} = require('../config/constants');

const historyEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    status: { type: String, enum: GRIEVANCE_STATUSES, required: true },
    remarks: { type: String, default: '' },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    performedByName: { type: String, default: 'System' },
    performedByRole: { type: String, default: 'system' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const grievanceSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    citizen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
      default: '',
    },
    category: {
      type: String,
      enum: COMPLAINT_CATEGORIES,
      required: [true, 'Category is required'],
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Complaint description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    severity: {
      type: String,
      enum: SEVERITY_LEVELS,
      default: 'Medium',
      index: true,
    },
    ward: {
      type: String,
      required: [true, 'Ward is required'],
      trim: true,
      index: true,
    },
    location: {
      type: String,
      required: [true, 'Location / landmark is required'],
      trim: true,
    },
    coordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    imageUrl: {
      type: String,
      default: '',
    },
    resolutionImageUrl: {
      type: String,
      default: '',
    },
    resolutionRemarks: {
      type: String,
      default: '',
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    assignedOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    acceptedByOfficer: {
      type: Boolean,
      default: false,
    },
    slaDurationHours: {
      type: Number,
      required: true,
      min: 1,
    },
    slaDeadline: {
      type: Date,
      required: true,
      index: true,
    },
    slaBreached: {
      type: Boolean,
      default: false,
      index: true,
    },
    breachedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    reopenedCount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: GRIEVANCE_STATUSES,
      default: 'Open',
      index: true,
    },
    riskScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
      index: true,
    },
    riskCategory: {
      type: String,
      enum: RISK_CATEGORIES,
      default: 'Low',
      index: true,
    },
    latestPrediction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prediction',
      default: null,
    },
    riskSummary: {
      explanation: { type: String, default: '' },
      recommendedIntervention: { type: String, default: '' },
      modelLabel: { type: String, default: 'Heuristic Risk Estimator v1.0 (Non-ML)' },
    },
    repeatCount: {
      type: Number,
      default: 0,
    },
    possibleDuplicates: [
      {
        grievance: { type: mongoose.Schema.Types.ObjectId, ref: 'Grievance' },
        ticketId: String,
        similarityScore: Number,
        _id: false,
      },
    ],
    reassignmentRequest: {
      requested: { type: Boolean, default: false },
      requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reason: { type: String, default: '' },
      suggestedDepartment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Department',
        default: null,
      },
      status: {
        type: String,
        enum: ['None', 'Pending', 'Approved', 'Rejected'],
        default: 'None',
      },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reviewedAt: { type: Date, default: null },
    },
    history: [historyEntrySchema],
  },
  {
    timestamps: true,
  }
);

grievanceSchema.index({ createdAt: -1 });
grievanceSchema.index({ department: 1, status: 1 });
grievanceSchema.index({ ward: 1, category: 1 });
grievanceSchema.index({ riskScore: -1, status: 1 });

module.exports = mongoose.model('Grievance', grievanceSchema);

