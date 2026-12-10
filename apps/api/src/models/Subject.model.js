import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    semesterNumber: { type: Number, required: true, min: 1, max: 16 },
    credits: { type: Number, required: true, default: 4 },
    type: {
      type: String,
      enum: ['theory', 'practical', 'elective', 'project'],
      default: 'theory',
    },
    maxInternalMarks: { type: Number, default: 30 },
    maxExternalMarks: { type: Number, default: 70 },
    passingMarks: { type: Number, default: 40 },
    assignedStaffId: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', default: null, index: true },
  },
  { timestamps: true }
);

subjectSchema.index({ collegeId: 1, code: 1 }, { unique: true });

export const Subject = mongoose.model('Subject', subjectSchema);
