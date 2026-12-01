const mongoose = require('mongoose');
const {
  COMPLAINT_CATEGORIES,
  DEFAULT_PREDICTION_WEIGHTS,
  DEFAULT_ESCALATION_THRESHOLDS,
} = require('../config/constants');

const slaConfigurationSchema = new mongoose.Schema(
  {
    configType: {
      type: String,
      enum: ['category', 'global'],
      default: 'category',
      index: true,
    },
    category: {
      type: String,
      enum: [...COMPLAINT_CATEGORIES, 'GLOBAL_POLICY'],
      required: true,
      unique: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    defaultSlaHours: {
      type: Number,
      default: 48,
      min: 1,
    },
    severityMultipliers: {
      Low: { type: Number, default: 1.5, min: 0.1 },
      Medium: { type: Number, default: 1.0, min: 0.1 },
      High: { type: Number, default: 0.65, min: 0.1 },
      Critical: { type: Number, default: 0.4, min: 0.1 },
    },
    historicalAvgResolutionHours: {
      type: Number,
      default: 36,
      min: 1,
    },
    predictionWeights: {
      remainingSlaWeight: {
        type: Number,
        default: DEFAULT_PREDICTION_WEIGHTS.remainingSlaWeight,
        min: 0,
        max: 100,
      },
      historicalCategoryWeight: {
        type: Number,
        default: DEFAULT_PREDICTION_WEIGHTS.historicalCategoryWeight,
        min: 0,
        max: 100,
      },
      departmentWorkloadWeight: {
        type: Number,
        default: DEFAULT_PREDICTION_WEIGHTS.departmentWorkloadWeight,
        min: 0,
        max: 100,
      },
      historicalBreachRateWeight: {
        type: Number,
        default: DEFAULT_PREDICTION_WEIGHTS.historicalBreachRateWeight,
        min: 0,
        max: 100,
      },
      severityWeight: {
        type: Number,
        default: DEFAULT_PREDICTION_WEIGHTS.severityWeight,
        min: 0,
        max: 100,
      },
      repeatIndicatorWeight: {
        type: Number,
        default: DEFAULT_PREDICTION_WEIGHTS.repeatIndicatorWeight,
        min: 0,
        max: 100,
      },
    },
    escalationThresholds: {
      mediumRisk: {
        type: Number,
        default: DEFAULT_ESCALATION_THRESHOLDS.mediumRisk,
        min: 1,
        max: 99,
      },
      atRiskMonitoring: {
        type: Number,
        default: DEFAULT_ESCALATION_THRESHOLDS.atRiskMonitoring,
        min: 1,
        max: 99,
      },
      supervisorEscalation: {
        type: Number,
        default: DEFAULT_ESCALATION_THRESHOLDS.supervisorEscalation,
        min: 1,
        max: 99,
      },
      urgentAdminIntervention: {
        type: Number,
        default: DEFAULT_ESCALATION_THRESHOLDS.urgentAdminIntervention,
        min: 1,
        max: 100,
      },
      repeatComplaintThreshold: {
        type: Number,
        default: DEFAULT_ESCALATION_THRESHOLDS.repeatComplaintThreshold,
        min: 1,
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('SLAConfiguration', slaConfigurationSchema);

