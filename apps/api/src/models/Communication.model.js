import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', default: null, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    category: {
      type: String,
      enum: ['system', 'attendance', 'exam', 'result', 'fee', 'assignment', 'leave', 'announcement'],
      default: 'system',
    },
    link: { type: String, default: '/notifications' },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Notification = mongoose.model('Notification', notificationSchema);

const announcementSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    category: {
      type: String,
      enum: ['general', 'academic', 'examination', 'fee', 'event', 'urgent'],
      default: 'general',
    },
    targetRoles: { type: [String], default: [] },
    isPinned: { type: Boolean, default: false },
    expiresAt: { type: Date, default: null },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const Announcement = mongoose.model('Announcement', announcementSchema);

const notificationTemplateSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    name: { type: String, required: true, trim: true },
    channel: { type: String, enum: ['in_app', 'email', 'push', 'whatsapp'], default: 'in_app' },
    subject: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const NotificationTemplate = mongoose.model('NotificationTemplate', notificationTemplateSchema);

const scheduledMessageSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    channels: { type: [String], default: ['in_app'] },
    targetRoles: { type: [String], default: [] },
    scheduledFor: { type: Date, required: true },
    status: { type: String, enum: ['scheduled', 'sent', 'cancelled'], default: 'scheduled' },
    recipientCount: { type: Number, default: 0 },
    deliveryLog: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const ScheduledMessage = mongoose.model('ScheduledMessage', scheduledMessageSchema);
