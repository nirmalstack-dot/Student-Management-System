import mongoose from 'mongoose';
import { SCOPES } from '@edunexus/constants';

const roleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true, lowercase: true, unique: true },
    description: { type: String, default: '', trim: true },
    scope: {
      type: String,
      required: true,
      enum: Object.values(SCOPES),
      default: SCOPES.OWN,
    },
    isSystem: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Role = mongoose.model('Role', roleSchema);
