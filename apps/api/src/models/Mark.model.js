import mongoose from 'mongoose';
import { MARKS_WORKFLOW_STATUS } from '@edunexus/constants';

const markSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    examinationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      required: true,
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    internalMarks: { type: Number, default: 0, min: 0 },
    externalMarks: { type: Number, default: 0, min: 0 },
    totalMarks: { type: Number, default: 0, min: 0 },
    maxMarks: { type: Number, default: 100 },
    passingMarks: { type: Number, default: 40 },
    isAbsent: { type: Boolean, default: false },
    grade: { type: String, default: 'F' },
    gradePoints: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    remarks: { type: String, default: '' },
    workflowStatus: {
      type: String,
      enum: Object.values(MARKS_WORKFLOW_STATUS),
      default: MARKS_WORKFLOW_STATUS.SUBMITTED,
      index: true,
    },
    correctionRequest: {
      requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reason: { type: String, default: '' },
      proposedInternal: { type: Number, default: null },
      proposedExternal: { type: Number, default: null },
      requestedAt: { type: Date, default: null },
    },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

markSchema.index({ examinationId: 1, subjectId: 1, studentId: 1 }, { unique: true });

export const Mark = mongoose.model('Mark', markSchema);
