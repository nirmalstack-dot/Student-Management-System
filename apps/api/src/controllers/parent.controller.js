import bcrypt from 'bcryptjs';
import { ROLES } from '@edunexus/constants';
import { env } from '../config/env.js';
import { ParentMeeting, ParentMessage, ParentProfile } from '../models/ParentPortal.model.js';
import { Student } from '../models/Student.model.js';
import { Staff } from '../models/Staff.model.js';
import { User } from '../models/User.model.js';
import { Role } from '../models/Role.model.js';
import { Attendance } from '../models/Attendance.model.js';
import { Mark } from '../models/Mark.model.js';
import { Result } from '../models/Result.model.js';
import { FeeStructure } from '../models/FeeStructure.model.js';
import { Payment } from '../models/Payment.model.js';
import { Assignment } from '../models/Assignment.model.js';
import { Announcement, Notification } from '../models/Communication.model.js';
import { logAudit } from '../services/audit.service.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

function assertParentAccessToStudent(user, studentId) {
  if (user.roleKey !== ROLES.PARENT) return true;
  const verified = user.parentProfile?.verifiedStudentIds || [];
  if (!verified.includes(String(studentId))) {
    throw new AppError(
      'Forbidden: student is not verified and linked to your parent account',
      403,
      'PARENT_CHILD_FORBIDDEN'
    );
  }
  return true;
}

export const listParentLinksAndChildrenController = asyncHandler(async (req, res) => {
  if (req.user.roleKey === ROLES.PARENT) {
    const profile = await ParentProfile.findOne({ userId: req.user._id })
      .populate({
        path: 'linkedStudents.studentId',
        populate: [
          { path: 'departmentId', select: 'name code' },
          { path: 'courseId', select: 'name code' },
          { path: 'sectionId', select: 'name' },
        ],
      })
      .lean();

    const verifiedChildren = (profile?.linkedStudents || [])
      .filter((l) => l.verificationStatus === 'verified' && l.studentId)
      .map((l) => ({
        relationship: l.relationship,
        verificationStatus: l.verificationStatus,
        student: l.studentId,
      }));

    return sendResponse(res, {
      message: 'Linked children fetched',
      data: { children: verifiedChildren, links: [] },
    });
  }

  const filter =
    req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId
      ? { collegeId: req.user.collegeId }
      : {};
  const links = await ParentProfile.find(filter)
    .populate('linkedStudents.studentId', 'name admissionNumber email')
    .sort({ createdAt: -1 })
    .lean();

  sendResponse(res, {
    message: 'Parent links fetched',
    data: { children: [], links },
  });
});

export const getChildOverviewController = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  assertParentAccessToStudent(req.user, studentId);

  const student = await Student.findById(studentId)
    .populate('departmentId', 'name code')
    .populate('courseId', 'name code')
    .populate('sectionId', 'name')
    .lean();
  if (!student) throw new AppError('Student not found', 404, 'STUDENT_NOT_FOUND');

  if (
    req.user.roleKey !== ROLES.SUPER_ADMIN &&
    req.user.collegeId &&
    String(student.collegeId) !== String(req.user.collegeId)
  ) {
    throw new AppError('Cross-college access forbidden', 403, 'SCOPE_FORBIDDEN');
  }

  const [attendance, marks, results, feeStructures, payments, assignments, announcements, notifications] =
    await Promise.all([
      Attendance.find({ studentId }).populate('subjectId', 'name code').sort({ date: -1 }).limit(30).lean(),
      Mark.find({ studentId, workflowStatus: 'published' }).populate('subjectId', 'name code').lean(),
      Result.find({ studentId, isPublished: true }).populate('examinationId', 'name code').sort({ semesterNumber: -1 }).lean(),
      FeeStructure.find({ courseId: student.courseId?._id, semesterNumber: student.semesterNumber, status: 'active' }).lean(),
      Payment.find({ studentId }).sort({ paidAt: -1 }).lean(),
      Assignment.find({
        ...(student.sectionId?._id ? { sectionId: student.sectionId._id } : { courseId: student.courseId?._id }),
      }).populate('subjectId', 'name code').sort({ dueDate: 1 }).lean(),
      Announcement.find({ collegeId: student.collegeId }).sort({ createdAt: -1 }).limit(10).lean(),
      Notification.find({ userId: student.userId }).sort({ createdAt: -1 }).limit(10).lean(),
    ]);

  const totalAtt = attendance.length;
  const presentAtt = attendance.filter((a) => ['present', 'on_duty'].includes(a.status)).length;
  const totalFee = feeStructures.reduce((s, f) => s + (f.totalAmount || 0), 0);
  const totalPaid = payments.reduce((s, p) => s + (p.amountPaid || 0) + (p.concessionAmount || 0), 0);

  sendResponse(res, {
    message: 'Child academic overview fetched',
    data: {
      student,
      stats: {
        attendancePercentage: totalAtt > 0 ? Number(((presentAtt / totalAtt) * 100).toFixed(1)) : 0,
        latestCgpa: results[0]?.cgpa || 0,
        pendingFeeDue: Math.max(0, totalFee - totalPaid),
        assignmentsCount: assignments.length,
      },
      attendance,
      marks,
      results,
      payments,
      assignments,
      announcements,
      notifications,
    },
  });
});

export const linkParentToStudentController = asyncHandler(async (req, res) => {
  const { parentName, parentEmail, parentPhone = '', studentId, relationship = 'Father', verificationStatus = 'verified' } = req.body;
  const student = await Student.findById(studentId);
  if (!student) throw new AppError('Student not found', 404, 'STUDENT_NOT_FOUND');

  let user = await User.findOne({ email: parentEmail.toLowerCase() });
  if (!user) {
    const parentRole = await Role.findOne({ key: ROLES.PARENT });
    const passwordHash = await bcrypt.hash('Parent@123', env.bcryptRounds);
    user = await User.create({
      name: parentName || `Parent of ${student.name}`,
      email: parentEmail.toLowerCase(),
      passwordHash,
      phone: parentPhone,
      roleId: parentRole._id,
      roleKey: ROLES.PARENT,
      collegeId: student.collegeId,
      mustChangePassword: true,
    });
  }

  let profile = await ParentProfile.findOne({ userId: user._id });
  if (!profile) {
    profile = new ParentProfile({
      collegeId: student.collegeId,
      userId: user._id,
      name: user.name,
      email: user.email,
      phone: parentPhone || user.phone,
      linkedStudents: [],
    });
  }

  const existingIdx = profile.linkedStudents.findIndex((l) => String(l.studentId) === String(student._id));
  const linkEntry = {
    studentId: student._id,
    relationship,
    verificationStatus,
    verifiedBy: verificationStatus === 'verified' ? req.user._id : null,
    verifiedAt: verificationStatus === 'verified' ? new Date() : null,
  };
  if (existingIdx >= 0) {
    profile.linkedStudents[existingIdx] = linkEntry;
  } else {
    profile.linkedStudents.push(linkEntry);
  }
  await profile.save();

  await logAudit({
    req,
    action: 'assign',
    module: 'parent_portal',
    resourceType: 'ParentProfile',
    resourceId: profile._id,
    description: `Linked parent ${user.email} to student ${student.admissionNumber} (${verificationStatus})`,
  });

  sendResponse(res, { statusCode: 201, message: 'Parent-student link saved', data: profile });
});

export const verifyParentLinkController = asyncHandler(async (req, res) => {
  const { profileId, studentId } = req.params;
  const { verificationStatus = 'verified' } = req.body;
  const profile = await ParentProfile.findById(profileId);
  if (!profile) throw new AppError('Parent profile not found', 404, 'NOT_FOUND');

  const link = profile.linkedStudents.find((l) => String(l.studentId) === String(studentId));
  if (!link) throw new AppError('Student link not found', 404, 'LINK_NOT_FOUND');

  link.verificationStatus = verificationStatus;
  link.verifiedBy = req.user._id;
  link.verifiedAt = new Date();
  await profile.save();

  sendResponse(res, { message: `Link status updated to ${verificationStatus}`, data: profile });
});

export const listParentMeetingsController = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }
  if (req.user.roleKey === ROLES.PARENT) {
    filter.parentUserId = req.user._id;
  } else if (req.user.roleKey === ROLES.STAFF && req.user.staffProfile?._id) {
    filter.staffId = req.user.staffProfile._id;
  }

  const meetings = await ParentMeeting.find(filter)
    .populate('studentId', 'name admissionNumber')
    .populate('staffId', 'name designation email')
    .populate('parentUserId', 'name email')
    .sort({ scheduledAt: 1 })
    .lean();

  sendResponse(res, { message: 'Parent meetings fetched', data: meetings });
});

export const createParentMeetingController = asyncHandler(async (req, res) => {
  const { studentId, staffId, scheduledAt, topic, mode = 'in_person', notes = '' } = req.body;
  assertParentAccessToStudent(req.user, studentId);

  const student = await Student.findById(studentId);
  const staff = await Staff.findById(staffId);
  if (!student || !staff) throw new AppError('Student or Staff not found', 404, 'NOT_FOUND');

  const meeting = await ParentMeeting.create({
    collegeId: student.collegeId,
    parentUserId: req.user._id,
    studentId: student._id,
    staffId: staff._id,
    scheduledAt,
    topic,
    mode,
    notes,
  });

  await Notification.create({
    collegeId: student.collegeId,
    userId: staff.userId,
    title: 'Parent Meeting Requested',
    message: `${req.user.name} requested a meeting regarding ${student.name}: ${topic}`,
    category: 'system',
    link: '/parent-portal',
  });

  sendResponse(res, { statusCode: 201, message: 'Meeting booked', data: meeting });
});

export const updateParentMeetingController = asyncHandler(async (req, res) => {
  const meeting = await ParentMeeting.findById(req.params.id);
  if (!meeting) throw new AppError('Meeting not found', 404, 'NOT_FOUND');

  if (req.body.status) meeting.status = req.body.status;
  if (req.body.teacherNotes !== undefined) meeting.teacherNotes = req.body.teacherNotes;
  await meeting.save();

  sendResponse(res, { message: 'Meeting updated', data: meeting });
});

export const listParentMessagesController = asyncHandler(async (req, res) => {
  const { studentId = '' } = req.query;
  const filter = {};
  if (req.user.roleKey === ROLES.PARENT) {
    filter.parentUserId = req.user._id;
    if (studentId) {
      assertParentAccessToStudent(req.user, studentId);
      filter.studentId = studentId;
    }
  } else if (req.user.roleKey === ROLES.STAFF && req.user.staffProfile?._id) {
    filter.staffId = req.user.staffProfile._id;
  } else if (req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }

  const messages = await ParentMessage.find(filter)
    .populate('studentId', 'name admissionNumber')
    .populate('staffId', 'name designation')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  sendResponse(res, { message: 'Messages fetched', data: messages });
});

export const sendParentMessageController = asyncHandler(async (req, res) => {
  const { studentId, staffId, parentUserId, message } = req.body;
  if (!message?.trim()) throw new AppError('Message cannot be empty', 400, 'MESSAGE_EMPTY');

  assertParentAccessToStudent(req.user, studentId);
  const student = await Student.findById(studentId);
  if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND');

  const resolvedParentUserId = req.user.roleKey === ROLES.PARENT ? req.user._id : parentUserId;
  const resolvedStaffId = req.user.roleKey === ROLES.STAFF ? req.user.staffProfile?._id : staffId;

  const doc = await ParentMessage.create({
    collegeId: student.collegeId,
    parentUserId: resolvedParentUserId,
    staffId: resolvedStaffId,
    studentId: student._id,
    senderUserId: req.user._id,
    senderName: req.user.name,
    senderRole: req.user.roleKey,
    message: message.trim(),
  });

  sendResponse(res, { statusCode: 201, message: 'Message sent', data: doc });
});
