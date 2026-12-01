const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema(
  {
    grievance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Grievance',
      required: true,
      unique: true,
    },
    citizen: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: [true, 'Overall rating is required'],
      min: 1,
      max: 5,
    },
    timelinessRating: {
      type: Number,
      min: 1,
      max: 5,
      default: 4,
    },
    communicationRating: {
      type: Number,
      min: 1,
      max: 5,
      default: 4,
    },
    resolvedSatisfactorily: {
      type: Boolean,
      required: true,
      default: true,
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, 'Feedback comment cannot exceed 1000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Feedback', feedbackSchema);

