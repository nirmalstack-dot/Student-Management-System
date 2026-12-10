import crypto from 'crypto';
import QRCode from 'qrcode';
import { ROLES } from '@edunexus/constants';
import {
  AttendanceCorrection,
  BiometricLog,
  QrAttendanceSession,
} from '../models/SmartAttendance.model.js';
import { Attendance } from '../models/Attendance.model.js';
import { Student } from '../models/Student.model.js';
import { Subject } from '../models/Subject.model.js';
import { logAudit } from '../services/audit.service.js';
import { buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const listQrSessionsController = asyncHandler(async (req, res) => {
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: null,
    staffField: null,
    ownerField: null,
  });
  const sessions = await QrAttendanceSession.find(filter)
    .populate('subjectId', 'name code')
    .populate('sectionId', 'name')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  sendResponse(res, { message: 'QR sessions fetched', data: sessions });
});

export const createQrSessionController = asyncHandler(async (req, res) => {
  const { departmentId, courseId, sectionId, subjectId, periodNumber = 1, validMinutes = 10, lateAfterMinutes = 5 } = req.body;
  const collegeId = req.user.collegeId || req.body.collegeId;
  if (!collegeId) throw new AppError('College context required', 400, 'COLLEGE_REQUIRED');

  const token = `QR-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const now = Date.now();
  const expiresAt = new Date(now + Number(validMinutes) * 60 * 1000);
  const lateAfterAt = new Date(now + Number(lateAfterMinutes) * 60 * 1000);

  const qrPayload = JSON.stringify({ token, subjectId, sectionId, periodNumber });
  const qrDataUrl = await QRCode.toDataURL(qrPayload);

  const sessionDoc = await QrAttendanceSession.create({
    collegeId,
    departmentId,
    courseId,
    sectionId,
    subjectId,
    staffId: req.user.staffProfile?._id || null,
    periodNumber,
    token,
    qrDataUrl,
    expiresAt,
    lateAfterAt,
    createdBy: req.user._id,
  });

  sendResponse(res, { statusCode: 201, message: 'QR attendance session started', data: sessionDoc });
});

export const qrCheckInController = asyncHandler(async (req, res) => {
  const { token } = req.body;
  const studentId = req.user.studentProfile?._id;
  if (!studentId) throw new AppError('Only students can perform QR check-in', 403, 'STUDENT_ONLY');

  const sessionDoc = await QrAttendanceSession.findOne({ token: String(token).trim() });
  if (!sessionDoc) throw new AppError('Invalid QR attendance token', 404, 'INVALID_QR');
  if (new Date() > new Date(sessionDoc.expiresAt)) {
    throw new AppError('QR attendance session has expired', 400, 'QR_EXPIRED');
  }

  const student = await Student.findById(studentId);
  if (!student || String(student.collegeId) !== String(sessionDoc.collegeId)) {
    throw new AppError('Student does not belong to this session college', 403, 'SCOPE_FORBIDDEN');
  }

  const isLate = new Date() > new Date(sessionDoc.lateAfterAt);
  const status = isLate ? 'late' : 'present';
  const dateKey = new Date().toISOString().slice(0, 10);

  const attendance = await Attendance.findOneAndUpdate(
    {
      studentId: student._id,
      subjectId: sessionDoc.subjectId,
      dateKey,
      periodNumber: sessionDoc.periodNumber,
    },
    {
      collegeId: sessionDoc.collegeId,
      departmentId: sessionDoc.departmentId,
      courseId: sessionDoc.courseId,
      sectionId: sessionDoc.sectionId,
      subjectId: sessionDoc.subjectId,
      studentId: student._id,
      staffId: sessionDoc.staffId,
      date: new Date(),
      dateKey,
      periodNumber: sessionDoc.periodNumber,
      status,
      remarks: `QR Check-in (${token})`,
      markedBy: req.user._id,
    },
    { upsert: true, new: true }
  );

  await QrAttendanceSession.findByIdAndUpdate(sessionDoc._id, {
    $addToSet: { markedStudentIds: student._id },
  });

  sendResponse(res, {
    statusCode: 201,
    message: `Checked in as ${status.toUpperCase()}`,
    data: attendance,
  });
});

export const importBiometricLogsController = asyncHandler(async (req, res) => {
  const { deviceId = 'BIO-GATE-01', deviceName = 'Campus Biometric Terminal', subjectId, punches = [] } = req.body;
  if (!Array.isArray(punches) || punches.length === 0) {
    throw new AppError('Provide at least one biometric punch entry', 400, 'EMPTY_IMPORT');
  }

  const collegeId = req.user.collegeId || req.body.collegeId;
  const subject = subjectId ? await Subject.findById(subjectId).lean() : null;
  const results = [];

  for (const p of punches) {
    const student = await Student.findOne({
      collegeId,
      admissionNumber: String(p.admissionNumber || '').toUpperCase(),
    }).lean();

    const punchTime = p.punchTime ? new Date(p.punchTime) : new Date();
    const punchStatus = p.isLate ? 'late' : 'present';

    const logDoc = await BiometricLog.create({
      collegeId,
      deviceId,
      deviceName,
      admissionNumber: String(p.admissionNumber || '').toUpperCase(),
      studentId: student?._id || null,
      punchTime,
      status: student ? punchStatus : 'unmatched',
      importedBy: req.user._id,
    });

    if (student && subject) {
      const dateKey = punchTime.toISOString().slice(0, 10);
      await Attendance.findOneAndUpdate(
        { studentId: student._id, subjectId: subject._id, dateKey, periodNumber: 1 },
        {
          collegeId,
          departmentId: student.departmentId,
          courseId: student.courseId,
          sectionId: student.sectionId || subject._id,
          subjectId: subject._id,
          studentId: student._id,
          date: punchTime,
          dateKey,
          periodNumber: 1,
          status: punchStatus,
          remarks: `Biometric Device ${deviceId}`,
          markedBy: req.user._id,
        },
        { upsert: true }
      );
    }
    results.push(logDoc);
  }

  await logAudit({
    req,
    action: 'create',
    module: 'smart_attendance',
    resourceType: 'BiometricLog',
    description: `Imported ${results.length} biometric attendance punches from ${deviceId}`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: `Imported ${results.length} biometric punches`,
    data: results,
  });
});

export const listBiometricLogsController = asyncHandler(async (req, res) => {
  const filter = req.user.collegeId ? { collegeId: req.user.collegeId } : {};
  const logs = await BiometricLog.find(filter)
    .populate('studentId', 'name admissionNumber')
    .sort({ punchTime: -1 })
    .limit(40)
    .lean();
  sendResponse(res, { message: 'Biometric logs fetched', data: logs });
});

export const listCorrectionsController = asyncHandler(async (req, res) => {
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    staffField: null,
  });
  const corrections = await AttendanceCorrection.find(filter)
    .populate('studentId', 'name admissionNumber')
    .populate('subjectId', 'name code')
    .sort({ createdAt: -1 })
    .lean();
  sendResponse(res, { message: 'Attendance corrections fetched', data: corrections });
});

export const createCorrectionController = asyncHandler(async (req, res) => {
  const student = req.user.studentProfile?._id
    ? await Student.findById(req.user.studentProfile._id)
    : await Student.findById(req.body.studentId);

  if (!student) throw new AppError('Student profile not found', 404, 'STUDENT_NOT_FOUND');

  const doc = await AttendanceCorrection.create({
    ...req.body,
    collegeId: student.collegeId,
    departmentId: student.departmentId,
    studentId: student._id,
    requestedBy: req.user._id,
  });
  sendResponse(res, { statusCode: 201, message: 'Correction request submitted', data: doc });
});

export const reviewCorrectionController = asyncHandler(async (req, res) => {
  const doc = await AttendanceCorrection.findById(req.params.id);
  if (!doc) throw new AppError('Correction request not found', 404, 'NOT_FOUND');
  if (req.user.roleKey === ROLES.HOD && String(doc.departmentId) !== String(req.user.departmentId)) {
    throw new AppError('Cannot review outside your department', 403, 'DEPARTMENT_FORBIDDEN');
  }

  const { status, reviewComment = '' } = req.body;
  doc.status = status;
  doc.reviewComment = reviewComment;
  doc.reviewedBy = req.user._id;
  await doc.save();

  if (status === 'approved') {
    const existing = await Attendance.findOne({
      studentId: doc.studentId,
      subjectId: doc.subjectId,
      dateKey: doc.dateKey,
    });
    if (existing) {
      existing.auditHistory.push({
        previousStatus: existing.status,
        newStatus: doc.requestedStatus,
        changedBy: req.user._id,
        changedByName: req.user.name,
        reason: `Correction approved: ${doc.reason}`,
      });
      existing.status = doc.requestedStatus;
      existing.approvalStatus = 'approved';
      existing.approvedBy = req.user._id;
      await existing.save();
    }
  }

  sendResponse(res, { message: `Correction ${status}`, data: doc });
});
