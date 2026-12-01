const mongoose = require('mongoose');
const { COMPLAINT_CATEGORIES } = require('../config/constants');

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Department code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    categories: {
      type: [String],
      enum: COMPLAINT_CATEGORIES,
      default: [],
    },
    headOfficer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    contactEmail: {
      type: String,
      trim: true,
      default: '',
    },
    contactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    // Seeded/computed historical baseline used safely by predictive risk engine
    historicalAvgResolutionHours: {
      type: Number,
      default: 42,
      min: 1,
    },
    historicalBreachRate: {
      type: Number,
      default: 18,
      min: 0,
      max: 100,
    },
    activeWorkloadCapacity: {
      type: Number,
      default: 25,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Department', departmentSchema);

