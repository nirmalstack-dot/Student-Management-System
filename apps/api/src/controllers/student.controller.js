import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { ROLES, STUDENT_STATUS } from '@edunexus/constants';
import { env } from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import { Student } from '../models/Student.model.js';
import { Enrollment } from '../models/Enrollment.model.js';
import { User } from '../models/User.model.js';
import { Role } from '../models/Role.model.js';
import { DocumentRecord } from '../models/Document.model.js';
import { Attendance } from '../models/Attendance.model.js';
import { Result } from '../models/Result.model.js';
import { Payment } from '../models/Payment.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';

async function generateAdmissionNumber(collegeId, session) {
  const year = new Date().getFullYear();
  const count = await Student.countDocuments({ collegeId }).session(session || null);
  return `ADM${year}${String(count + 1).padStart(4, '0')}`;
}

export const listStudentsController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 15,
    search = '',
    departmentId = '',
    courseId = '',
    sectionId = '',
    status = '',
    startDate = '',
    endDate = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: req.user.roleKey === ROLES.STUDENT ? '_id' : null,
    staffField: null,
  });

  if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;
  if (courseId) filter.courseId = courseId;
  if (sectionId) filter.sectionId = sectionId;
  if (status) filter.status = status;

  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.admissionDate = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    filter.$or = [
      { name: regex },
      { admissionNumber: regex },
      { rollNumber: regex },
      { email: regex },
    ];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['createdAt', 'admissionDate', 'name', 'admissionNumber', 'rollNumber', 'semesterNumber', 'status'],
    defaultSort: { createdAt: -1 },
  });

  const [students, total] = await Promise.all([
    Student.find(filter)
      .populate('departmentId', 'name code')
      .populate('courseId', 'name code programType')
      .populate('sectionId', 'name')
      .populate('academicYearId', 'name')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Student.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Students fetched',
    data: students,
    meta: toMeta(total),
  });
});

export const createStudentController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  if (!collegeId) throw new AppError('College context required', 400, 'COLLEGE_REQUIRED');

  const existingUser = await User.findOne({ email: req.body.email.toLowerCase() });
  if (existingUser) {
    throw new AppError('A user with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const studentRole = await Role.findOne({ key: ROLES.STUDENT });
  if (!studentRole) throw new AppError('Student role missing', 500, 'ROLE_MISSING');

  const rawPassword = req.body.password || 'Student@123';
  const passwordHash = await bcrypt.hash(rawPassword, env.bcryptRounds);

  const created = await runInTransaction(async (session) => {
    const admissionNumber = await generateAdmissionNumber(collegeId, session);
    const [user] = await User.create(
      [
        {
          name: req.body.name,
          email: req.body.email.toLowerCase(),
          passwordHash,
          phone: req.body.phone,
          roleId: studentRole._id,
          roleKey: ROLES.STUDENT,
          collegeId,
          departmentId: req.body.departmentId,
          mustChangePassword: !req.body.password,
        },
      ],
      session ? { session } : {}
    );

    const [student] = await Student.create(
      [
        {
          ...req.body,
          collegeId,
          userId: user._id,
          admissionNumber,
          rollNumber: req.body.rollNumber || admissionNumber,
          semesterId: req.body.semesterId || null,
          sectionId: req.body.sectionId || null,
        },
      ],
      session ? { session } : {}
    );

    await Enrollment.create(
      [
        {
          collegeId,
          studentId: student._id,
          academicYearId: req.body.academicYearId,
          departmentId: req.body.departmentId,
          courseId: req.body.courseId,
          semesterId: req.body.semesterId || null,
          sectionId: req.body.sectionId || null,
          semesterNumber: req.body.semesterNumber || 1,
          status: 'enrolled',
        },
      ],
      session ? { session } : {}
    );

    return student;
  });

  await logAudit({
    req,
    action: 'create',
    module: 'students',
    resourceType: 'Student',
    resourceId: created._id,
    description: `Admitted student ${created.name} (${created.admissionNumber})`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: `Student admitted successfully (${created.admissionNumber})`,
    data: created,
  });
});

export const getStudentController = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id)
    .populate('departmentId', 'name code')
    .populate('courseId', 'name code programType totalSemesters')
    .populate('sectionId', 'name')
    .populate('academicYearId', 'name')
    .lean();

  assertResourceOwnership(req.user, student, { isStudentModel: true });

  const [enrollments, documents, attendanceCount, presentCount, results, payments] =
    await Promise.all([
      Enrollment.find({ studentId: student._id })
        .populate('academicYearId', 'name')
        .populate('sectionId', 'name')
        .sort({ semesterNumber: 1 })
        .lean(),
      DocumentRecord.find({ ownerType: 'student', ownerId: student._id }).sort({ createdAt: -1 }).lean(),
      Attendance.countDocuments({ studentId: student._id }),
      Attendance.countDocuments({ studentId: student._id, status: { $in: ['present', 'on_duty'] } }),
      Result.find({ studentId: student._id, isPublished: true }).sort({ semesterNumber: 1 }).lean(),
      Payment.find({ studentId: student._id }).sort({ paidAt: -1 }).lean(),
    ]);

  const qrPayload = JSON.stringify({
    id: student._id,
    admissionNumber: student.admissionNumber,
    name: student.name,
    course: student.courseId?.code,
  });
  const idCardQr = await QRCode.toDataURL(qrPayload);

  sendResponse(res, {
    message: 'Student details fetched',
    data: {
      student,
      enrollments,
      documents,
      attendanceStats: {
        total: attendanceCount,
        present: presentCount,
        percentage: attendanceCount > 0 ? Number(((presentCount / attendanceCount) * 100).toFixed(1)) : 0,
      },
      results,
      payments,
      idCardQr,
    },
  });
});

export const updateStudentController = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  assertResourceOwnership(req.user, student, { isStudentModel: true });

  Object.assign(student, {
    ...req.body,
    semesterId: req.body.semesterId === '' ? null : req.body.semesterId ?? student.semesterId,
    sectionId: req.body.sectionId === '' ? null : req.body.sectionId ?? student.sectionId,
  });
  await student.save();

  await User.findByIdAndUpdate(student.userId, {
    name: student.name,
    phone: student.phone,
    departmentId: student.departmentId,
  });

  await logAudit({
    req,
    action: 'update',
    module: 'students',
    resourceType: 'Student',
    resourceId: student._id,
    description: `Updated student ${student.admissionNumber}`,
  });

  sendResponse(res, { message: 'Student updated', data: student });
});

export const promoteStudentController = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  assertResourceOwnership(req.user, student, { isStudentModel: true });

  const nextSemester = Number(req.body.semesterNumber || student.semesterNumber + 1);
  const nextAcademicYearId = req.body.academicYearId || student.academicYearId;

  await runInTransaction(async (session) => {
    await Enrollment.updateMany(
      { studentId: student._id, status: 'enrolled' },
      { status: 'promoted' },
      session ? { session } : {}
    );

    student.semesterNumber = nextSemester;
    student.academicYearId = nextAcademicYearId;
    if (req.body.sectionId !== undefined) student.sectionId = req.body.sectionId || null;
    if (req.body.semesterId !== undefined) student.semesterId = req.body.semesterId || null;
    student.status = STUDENT_STATUS.ACTIVE;
    await student.save(session ? { session } : {});

    await Enrollment.findOneAndUpdate(
      {
        studentId: student._id,
        academicYearId: nextAcademicYearId,
        semesterNumber: nextSemester,
      },
      {
        collegeId: student.collegeId,
        studentId: student._id,
        academicYearId: nextAcademicYearId,
        departmentId: student.departmentId,
        courseId: student.courseId,
        semesterId: student.semesterId,
        sectionId: student.sectionId,
        semesterNumber: nextSemester,
        status: 'enrolled',
      },
      { upsert: true, new: true, ...(session ? { session } : {}) }
    );
  });

  await logAudit({
    req,
    action: 'update',
    module: 'students',
    resourceType: 'Student',
    resourceId: student._id,
    description: `Promoted ${student.admissionNumber} to semester ${nextSemester}`,
  });

  sendResponse(res, { message: `Student promoted to Semester ${nextSemester}`, data: student });
});

export const transferOrAlumniStudentController = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  assertResourceOwnership(req.user, student, { isStudentModel: true });

  const { targetStatus, reason = '', destinationInstitution = '', graduationYear } = req.body;
  if (![STUDENT_STATUS.TRANSFERRED, STUDENT_STATUS.ALUMNI].includes(targetStatus)) {
    throw new AppError('Invalid target status for transfer/alumni transition', 400, 'INVALID_STATUS');
  }

  student.status = targetStatus;
  if (targetStatus === STUDENT_STATUS.TRANSFERRED) {
    student.transferDetails = {
      reason,
      destinationInstitution,
      transferredAt: new Date(),
    };
  } else {
    student.graduationYear = graduationYear || new Date().getFullYear();
  }
  await student.save();

  await logAudit({
    req,
    action: 'update',
    module: 'students',
    resourceType: 'Student',
    resourceId: student._id,
    description: `Marked ${student.admissionNumber} as ${targetStatus}`,
  });

  sendResponse(res, { message: `Student marked as ${targetStatus}`, data: student });
});

export const uploadStudentDocumentController = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  assertResourceOwnership(req.user, student, { isStudentModel: true });

  if (!req.file) throw new AppError('Document file is required', 400, 'FILE_REQUIRED');

  const doc = await DocumentRecord.create({
    collegeId: student.collegeId,
    ownerType: 'student',
    ownerId: student._id,
    title: req.body.title || req.file.originalname,
    category: req.body.category || 'certificate',
    fileName: req.file.filename,
    mimeType: req.file.mimetype,
    sizeBytes: req.file.size,
    fileUrl: `/uploads/${req.file.filename}`,
    uploadedBy: req.user.id,
  });

  sendResponse(res, { statusCode: 201, message: 'Document uploaded', data: doc });
});

export const deleteStudentController = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id);
  if (!student) throw new AppError('Student not found', 404, 'STUDENT_NOT_FOUND');
  assertResourceOwnership(req.user, student, { isStudentModel: true });

  student.status = STUDENT_STATUS.DROPPED;
  await student.save();

  if (student.userId) {
    await User.findByIdAndUpdate(student.userId, { isActive: false });
  }

  await logAudit({
    req,
    action: 'delete',
    module: 'students',
    resourceType: 'Student',
    resourceId: student._id,
    description: `Archived student ${student.admissionNumber} (${student.name})`,
  });

  sendResponse(res, { message: `Student ${student.admissionNumber} archived`, data: student });
});
