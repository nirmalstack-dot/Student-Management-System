import mongoose from 'mongoose';
import { ACTIONS, MODULES } from '@edunexus/constants';

const permissionSchema = new mongoose.Schema(
  {
    module: {
      type: String,
      required: true,
      enum: Object.values(MODULES),
      index: true,
    },
    action: {
      type: String,
      required: true,
      enum: Object.values(ACTIONS),
    },
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

permissionSchema.index({ module: 1, action: 1 }, { unique: true });

export const Permission = mongoose.model('Permission', permissionSchema);
