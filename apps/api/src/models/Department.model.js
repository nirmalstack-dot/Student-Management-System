import mongoose from 'mongoose';

const departmentSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, default: '', trim: true },
    hodId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    coordinatorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    contactEmail: { type: String, default: '', trim: true },
    contactPhone: { type: String, default: '', trim: true },
    establishedYear: { type: Number },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);

departmentSchema.index({ collegeId: 1, code: 1 }, { unique: true });

export const Department = mongoose.model('Department', departmentSchema);
