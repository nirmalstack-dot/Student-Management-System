import mongoose from 'mongoose';
import { DEFAULT_THEME_CONFIG } from '@edunexus/constants';

const colorTokensSchema = new mongoose.Schema(
  {
    primary: { type: String, default: DEFAULT_THEME_CONFIG.colors.primary },
    secondary: { type: String, default: DEFAULT_THEME_CONFIG.colors.secondary },
    accent: { type: String, default: DEFAULT_THEME_CONFIG.colors.accent },
    background: { type: String, default: DEFAULT_THEME_CONFIG.colors.background },
    sidebar: { type: String, default: DEFAULT_THEME_CONFIG.colors.sidebar },
    card: { type: String, default: DEFAULT_THEME_CONFIG.colors.card },
    text: { type: String, default: DEFAULT_THEME_CONFIG.colors.text },
    textMuted: { type: String, default: DEFAULT_THEME_CONFIG.colors.textMuted },
    border: { type: String, default: DEFAULT_THEME_CONFIG.colors.border },
  },
  { _id: false }
);

const gradientSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: true },
    angle: { type: Number, default: 135, min: 0, max: 360 },
    startColor: { type: String, default: DEFAULT_THEME_CONFIG.colors.primary },
    endColor: { type: String, default: DEFAULT_THEME_CONFIG.colors.secondary },
  },
  { _id: false }
);

const customPresetSubSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    mode: { type: String, enum: ['light', 'dark', 'system'], default: 'dark' },
    colors: { type: colorTokensSchema, required: true },
    gradient: { type: gradientSchema, default: () => ({}) },
    glassBlur: { type: Number, default: 16 },
    borderRadius: { type: Number, default: 16 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const themeSettingsSchema = new mongoose.Schema(
  {
    scope: {
      type: String,
      enum: ['global', 'college', 'user'],
      required: true,
      index: true,
    },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    presetId: { type: String, default: DEFAULT_THEME_CONFIG.presetId },
    mode: { type: String, enum: ['light', 'dark', 'system'], default: 'dark' },
    colors: { type: colorTokensSchema, default: () => ({ ...DEFAULT_THEME_CONFIG.colors }) },
    gradient: { type: gradientSchema, default: () => ({ ...DEFAULT_THEME_CONFIG.gradient }) },
    glassBlur: { type: Number, default: 16, min: 0, max: 40 },
    borderRadius: { type: Number, default: 16, min: 4, max: 28 },
    allowUserCustomization: { type: Boolean, default: true },
    customPresets: { type: [customPresetSubSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

themeSettingsSchema.index({ scope: 1, collegeId: 1, userId: 1 }, { unique: true });

export const ThemeSettings = mongoose.model('ThemeSettings', themeSettingsSchema);
