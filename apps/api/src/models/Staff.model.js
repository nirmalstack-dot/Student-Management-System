import mongoose from 'mongoose';

const staffSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    employeeCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    designation: { type: String, required: true, trim: true },
    qualification: { type: String, required: true, trim: true },
    experienceYears: { type: Number, default: 0 },
    specialization: { type: String, default: '' },
    joiningDate: { type: Date, required: true },
    salary: { type: Number, default: 0 },
    maxWeeklyHours: { type: Number, default: 24 },
    assignedSubjectIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject' }],
    assignedSectionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Section' }],
    status: {
      type: String,
      enum: ['active', 'on_leave', 'resigned', 'retired'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

staffSchema.index({ name: 'text', employeeCode: 'text', email: 'text', designation: 'text' });

export const Staff = mongoose.model('Staff', staffSchema);
