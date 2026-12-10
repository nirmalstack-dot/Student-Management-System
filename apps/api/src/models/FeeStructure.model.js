import mongoose from 'mongoose';

const feeComponentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    isOptional: { type: Boolean, default: false },
  },
  { _id: false }
);

const feeStructureSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
      index: true,
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    semesterNumber: { type: Number, required: true, min: 1, max: 16 },
    name: { type: String, required: true, trim: true },
    components: { type: [feeComponentSchema], required: true },
    totalAmount: { type: Number, required: true, min: 0 },
    dueDate: { type: Date, required: true },
    lateFeePerDay: { type: Number, default: 0 },
    allowInstallments: { type: Boolean, default: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

feeStructureSchema.index({ academicYearId: 1, courseId: 1, semesterNumber: 1 }, { unique: true });

export const FeeStructure = mongoose.model('FeeStructure', feeStructureSchema);
