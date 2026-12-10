import mongoose from 'mongoose';

const responseSubSchema = new mongoose.Schema(
  {
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, required: true },
    authorRole: { type: String, required: true },
    message: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const grievanceSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null, index: true },
    ticketNumber: { type: String, required: true, unique: true, uppercase: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    submittedByName: { type: String, required: true },
    isAnonymous: { type: Boolean, default: false },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ['academic', 'examination', 'hostel', 'transport', 'fees', 'harassment', 'infrastructure', 'other'],
      default: 'academic',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'escalated', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    escalationLevel: { type: Number, default: 0 },
    escalatedAt: { type: Date, default: null },
    responses: { type: [responseSubSchema], default: [] },
    resolutionFeedback: {
      rating: { type: Number, min: 1, max: 5, default: null },
      comment: { type: String, default: '' },
    },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Grievance = mongoose.model('Grievance', grievanceSchema);
