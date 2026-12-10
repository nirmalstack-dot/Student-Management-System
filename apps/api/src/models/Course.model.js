import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    programType: {
      type: String,
      enum: ['UG', 'PG', 'Diploma', 'PhD', 'Certificate'],
      default: 'UG',
    },
    durationYears: { type: Number, required: true, min: 1, max: 8 },
    totalSemesters: { type: Number, required: true, min: 1, max: 16 },
    totalCredits: { type: Number, default: 160 },
    description: { type: String, default: '' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

courseSchema.index({ collegeId: 1, code: 1 }, { unique: true });

export const Course = mongoose.model('Course', courseSchema);
