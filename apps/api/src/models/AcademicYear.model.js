import mongoose from 'mongoose';

const academicYearSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    name: { type: String, required: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false, index: true },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'completed', 'archived'],
      default: 'active',
    },
  },
  { timestamps: true }
);

academicYearSchema.index({ collegeId: 1, name: 1 }, { unique: true });

export const AcademicYear = mongoose.model('AcademicYear', academicYearSchema);
