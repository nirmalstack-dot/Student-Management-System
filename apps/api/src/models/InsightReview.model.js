import mongoose from 'mongoose';

const insightReviewSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, unique: true },
    riskLevel: { type: String, enum: ['low', 'medium', 'high'], required: true },
    riskScore: { type: Number, required: true },
    reviewStatus: {
      type: String,
      enum: ['pending_review', 'intervention_planned', 'resolved', 'dismissed'],
      default: 'pending_review',
    },
    teacherNotes: { type: String, default: '' },
    actionPlan: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const InsightReview = mongoose.model('InsightReview', insightReviewSchema);
