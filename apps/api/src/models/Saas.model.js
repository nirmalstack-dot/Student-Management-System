import mongoose from 'mongoose';

const campusBranchSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    city: { type: String, required: true },
    address: { type: String, default: '' },
    isMainCampus: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);
campusBranchSchema.index({ collegeId: 1, code: 1 }, { unique: true });
export const CampusBranch = mongoose.model('CampusBranch', campusBranchSchema);

const apiIntegrationSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', default: null, index: true },
    name: { type: String, required: true, trim: true },
    keyPrefix: { type: String, required: true },
    keyHash: { type: String, required: true, select: false },
    scopes: { type: [String], default: ['students:read', 'attendance:read'] },
    webhookUrl: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const ApiIntegration = mongoose.model('ApiIntegration', apiIntegrationSchema);
