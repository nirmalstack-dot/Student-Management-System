import { LEAVE_STATUS, ROLES } from '@edunexus/constants';
import {
  Announcement,
  Notification,
  NotificationTemplate,
  ScheduledMessage,
} from '../models/Communication.model.js';
import { Complaint, Leave } from '../models/LeaveAndComplaint.model.js';
import { User } from '../models/User.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

// ================= NOTIFICATIONS =================
export const listNotificationsController = asyncHandler(async (req, res) => {
  const limit = Number(req.query.limit || 25);
  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(limit).lean(),
    Notification.countDocuments({ userId: req.user._id, isRead: false }),
  ]);

  sendResponse(res, {
    message: 'Notifications fetched',
    data: { notifications, unreadCount },
  });
});

export const markNotificationReadController = asyncHandler(async (req, res) => {
  await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { isRead: true, readAt: new Date() }
  );
  sendResponse(res, { message: 'Notification marked as read' });
});

export const markAllNotificationsReadController = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { userId: req.user._id, isRead: false },
    { isRead: true, readAt: new Date() }
  );
  sendResponse(res, { message: 'All notifications marked as read' });
});

// ================= ANNOUNCEMENTS =================
export const listAnnouncementsController = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }
  if (![ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(req.user.roleKey)) {
    filter.$or = [{ targetRoles: { $size: 0 } }, { targetRoles: req.user.roleKey }];
  }

  const announcements = await Announcement.find(filter)
    .populate('publishedBy', 'name roleKey')
    .populate('departmentId', 'name code')
    .sort({ isPinned: -1, createdAt: -1 })
    .limit(40)
    .lean();

  sendResponse(res, { message: 'Announcements fetched', data: announcements });
});

export const createAnnouncementController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  const announcement = await Announcement.create({
    ...req.body,
    collegeId,
    departmentId: req.body.departmentId || null,
    publishedBy: req.user._id,
  });

  // Fan out in-app notifications to targeted users
  const userFilter = { collegeId, isActive: true };
  if (req.body.targetRoles?.length) {
    userFilter.roleKey = { $in: req.body.targetRoles };
  }
  if (req.body.departmentId) {
    userFilter.departmentId = req.body.departmentId;
  }
  const recipients = await User.find(userFilter).select('_id').limit(500).lean();
  if (recipients.length) {
    await Notification.insertMany(
      recipients.map((u) => ({
        collegeId,
        userId: u._id,
        title: announcement.title,
        message: announcement.content.slice(0, 140),
        category: 'announcement',
        link: '/notifications',
      }))
    );
  }

  sendResponse(res, { statusCode: 201, message: 'Announcement published', data: announcement });
});

// ================= LEAVES =================
export const listLeavesController = asyncHandler(async (req, res) => {
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: false,
    studentField: null,
    staffField: null,
    ownerField: 'applicantId',
  });
  if (req.user.roleKey === ROLES.STAFF) {
    filter.applicantId = req.user._id;
  }

  const leaves = await Leave.find(filter).sort({ createdAt: -1 }).lean();
  sendResponse(res, { message: 'Leave requests fetched', data: leaves });
});

export const createLeaveController = asyncHandler(async (req, res) => {
  const leave = await Leave.create({
    ...req.body,
    collegeId: req.user.collegeId,
    departmentId: req.user.departmentId || null,
    applicantId: req.user._id,
    applicantRole: req.user.roleKey,
    applicantName: req.user.name,
  });
  sendResponse(res, { statusCode: 201, message: 'Leave request submitted', data: leave });
});

export const reviewLeaveController = asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id);
  assertResourceOwnership(req.user, leave);

  const { status, reviewComment = '' } = req.body;
  if (![LEAVE_STATUS.APPROVED, LEAVE_STATUS.HOD_APPROVED, LEAVE_STATUS.REJECTED].includes(status)) {
    throw new AppError('Invalid leave review status', 400, 'INVALID_STATUS');
  }

  leave.status = status;
  leave.reviewComment = reviewComment;
  leave.reviewedBy = req.user._id;
  leave.reviewedAt = new Date();
  await leave.save();

  await Notification.create({
    collegeId: leave.collegeId,
    userId: leave.applicantId,
    title: `Leave Request ${status.toUpperCase()}`,
    message: `Your leave from ${new Date(leave.startDate).toDateString()} was ${status}.`,
    category: 'leave',
    link: '/notifications',
  });

  await logAudit({
    req,
    action: status === LEAVE_STATUS.REJECTED ? 'reject' : 'approve',
    module: 'leaves',
    resourceType: 'Leave',
    resourceId: leave._id,
    description: `Leave request for ${leave.applicantName} marked ${status}`,
  });

  sendResponse(res, { message: `Leave ${status}`, data: leave });
});

// ================= COMPLAINTS =================
export const listComplaintsController = asyncHandler(async (req, res) => {
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: false,
    studentField: null,
    staffField: null,
    ownerField: 'submittedBy',
  });
  if (req.user.roleKey === ROLES.STAFF) {
    filter.submittedBy = req.user._id;
  }

  const complaints = await Complaint.find(filter).sort({ createdAt: -1 }).lean();
  sendResponse(res, { message: 'Complaints fetched', data: complaints });
});

export const createComplaintController = asyncHandler(async (req, res) => {
  const complaint = await Complaint.create({
    ...req.body,
    collegeId: req.user.collegeId,
    departmentId: req.user.departmentId || null,
    submittedBy: req.user._id,
    submittedByName: req.user.name,
  });
  sendResponse(res, { statusCode: 201, message: 'Complaint registered', data: complaint });
});

export const resolveComplaintController = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id);
  assertResourceOwnership(req.user, complaint);

  complaint.status = req.body.status || 'resolved';
  complaint.resolutionNote = req.body.resolutionNote || '';
  if (complaint.status === 'resolved' || complaint.status === 'closed') {
    complaint.resolvedAt = new Date();
  }
  await complaint.save();

  await Notification.create({
    collegeId: complaint.collegeId,
    userId: complaint.submittedBy,
    title: `Complaint ${complaint.status.toUpperCase()}`,
    message: `"${complaint.title}" status updated to ${complaint.status}.`,
    category: 'system',
    link: '/notifications',
  });

  sendResponse(res, { message: 'Complaint updated', data: complaint });
});

// ================= COMMUNICATION CENTER: TEMPLATES & MULTI-CHANNEL DISPATCH =================
export const listTemplatesController = asyncHandler(async (req, res) => {
  const filter = req.user.collegeId ? { collegeId: req.user.collegeId } : {};
  const templates = await NotificationTemplate.find(filter).sort({ createdAt: -1 }).lean();
  sendResponse(res, { message: 'Notification templates fetched', data: templates });
});

export const createTemplateController = asyncHandler(async (req, res) => {
  const template = await NotificationTemplate.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
    createdBy: req.user._id,
  });
  sendResponse(res, { statusCode: 201, message: 'Template saved', data: template });
});

export const listScheduledMessagesController = asyncHandler(async (req, res) => {
  const filter = req.user.collegeId ? { collegeId: req.user.collegeId } : {};
  const messages = await ScheduledMessage.find(filter).sort({ scheduledFor: -1 }).lean();
  sendResponse(res, { message: 'Scheduled messages fetched', data: messages });
});

export const dispatchOrScheduleMessageController = asyncHandler(async (req, res) => {
  const { title, body, channels = ['in_app'], targetRoles = [], scheduledFor = null } = req.body;
  const collegeId = req.body.collegeId || req.user.collegeId;
  const sendNow = !scheduledFor || new Date(scheduledFor) <= new Date();

  const userFilter = { collegeId, isActive: true };
  if (targetRoles.length) userFilter.roleKey = { $in: targetRoles };
  const recipients = await User.find(userFilter).select('_id email phone').limit(500).lean();

  if (sendNow && channels.includes('in_app') && recipients.length) {
    await Notification.insertMany(
      recipients.map((u) => ({
        collegeId,
        userId: u._id,
        title,
        message: body.slice(0, 180),
        category: 'announcement',
        link: '/notifications',
      }))
    );
  }

  const msg = await ScheduledMessage.create({
    collegeId,
    title,
    body,
    channels,
    targetRoles,
    scheduledFor: scheduledFor ? new Date(scheduledFor) : new Date(),
    status: sendNow ? 'sent' : 'scheduled',
    recipientCount: recipients.length,
    deliveryLog: `Dispatched via [${channels.join(', ')}] to ${recipients.length} recipients`,
    createdBy: req.user._id,
  });

  await logAudit({
    req,
    action: 'create',
    module: 'communication',
    resourceType: 'ScheduledMessage',
    resourceId: msg._id,
    description: `${sendNow ? 'Sent' : 'Scheduled'} bulk message "${title}" via ${channels.join(',')}`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: sendNow ? `Dispatched to ${recipients.length} users` : 'Message scheduled',
    data: msg,
  });
});
