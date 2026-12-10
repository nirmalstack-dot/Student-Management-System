import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const refreshTokenSubSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    userAgent: { type: String, default: 'Unknown' },
    ipAddress: { type: String, default: '0.0.0.0' },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const loginHistorySubSchema = new mongoose.Schema(
  {
    ipAddress: { type: String, default: '0.0.0.0' },
    userAgent: { type: String, default: 'Unknown' },
    status: { type: String, enum: ['success', 'failed', 'locked'], required: true },
    reason: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    phone: { type: String, trim: true, default: '' },
    avatarUrl: { type: String, default: '' },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
      required: true,
      index: true,
    },
    roleKey: { type: String, required: true, index: true },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    extraPermissionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Permission' }],
    revokedPermissionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Permission' }],
    isActive: { type: Boolean, default: true, index: true },
    mustChangePassword: { type: Boolean, default: false },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    resetPasswordTokenHash: { type: String, select: false, default: null },
    resetPasswordExpiresAt: { type: Date, select: false, default: null },
    refreshTokens: { type: [refreshTokenSubSchema], select: false, default: [] },
    loginHistory: { type: [loginHistorySubSchema], default: [] },
  },
  { timestamps: true }
);

userSchema.index({ name: 'text', email: 'text' });

userSchema.methods.comparePassword = function comparePassword(plainText) {
  return bcrypt.compare(plainText, this.passwordHash);
};

userSchema.methods.isLocked = function isLocked() {
  return Boolean(this.lockUntil && this.lockUntil.getTime() > Date.now());
};

export const User = mongoose.model('User', userSchema);
