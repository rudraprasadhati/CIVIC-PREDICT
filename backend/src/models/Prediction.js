const mongoose = require('mongoose');
const { RISK_CATEGORIES } = require('../config/constants');

const factorSchema = new mongoose.Schema(
  {
    factor: { type: String, required: true },
    label: { type: String, required: true },
    weight: { type: Number, required: true },
    rawScore: { type: Number, required: true },
    weightedContribution: { type: Number, required: true },
    detail: { type: String, required: true },
  },
  { _id: false }
);

const predictionSchema = new mongoose.Schema(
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
    riskScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    riskCategory: {
      type: String,
      enum: RISK_CATEGORIES,
      required: true,
    },
    contributingFactors: [factorSchema],
    explanation: {
      type: String,
      required: true,
    },
    recommendedIntervention: {
      type: String,
      required: true,
    },
    modelLabel: {
      type: String,
      default: 'Heuristic Risk Estimator v1.0 (Non-ML)',
    },
    triggerEvent: {
      type: String,
      default: 'created',
    },
    calculatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

predictionSchema.index({ grievance: 1, calculatedAt: -1 });

module.exports = mongoose.model('Prediction', predictionSchema);

