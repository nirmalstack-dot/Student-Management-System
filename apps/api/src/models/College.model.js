import mongoose from 'mongoose';

const collegeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true, unique: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    website: { type: String, trim: true, default: '' },
    establishedYear: { type: Number },
    logoUrl: { type: String, default: '' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
    settings: {
      attendanceShortageThreshold: { type: Number, default: 75 },
      passingPercentage: { type: Number, default: 40 },
      lateFeePerDay: { type: Number, default: 50 },
      gradeScale: { type: Array, default: [] },
      workingDays: { type: [String], default: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] },
      holidays: { type: Array, default: [] },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

collegeSchema.index({ name: 'text', code: 'text', city: 'text' });

export const College = mongoose.model('College', collegeSchema);
