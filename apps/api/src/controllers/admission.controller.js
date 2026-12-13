import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { buildPaginationMeta } from '@edunexus/shared';
import { ADMISSION_STAGES, ROLES } from '@edunexus/constants';
import { env } from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import { AdmissionApplication } from '../models/AdmissionApplication.model.js';
import { Student } from '../models/Student.model.js';
import { Enrollment } from '../models/Enrollment.model.js';
import { User } from '../models/User.model.js';
import { Role } from '../models/Role.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';

export const listAdmissionsController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 15,
    search = '',
    stage = '',
    departmentId = '',
    leadSource = '',
    startDate = '',
    endDate = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;
  const filter = buildScopeFilter(req.user, {
    studentField: null,
    staffField: null,
    ownerField: null,
  });

  if (stage) filter.stage = stage;
  if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;
  if (leadSource) filter.leadSource = leadSource;

  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.createdAt = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    filter.$or = [
      { applicantName: regex },
      { applicationNumber: regex },
      { email: regex },
    ];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['createdAt', 'meritScore', 'qualifyingPercentage', 'applicantName', 'applicationNumber', 'stage'],
    defaultSort: { createdAt: -1 },
  });

  const [applications, total] = await Promise.all([
    AdmissionApplication.find(filter)
      .populate('departmentId', 'name code')
      .populate('courseId', 'name code')
      .populate('academicYearId', 'name')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    AdmissionApplication.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Admission applications fetched',
    data: applications,
    meta: toMeta(total),
  });
});

export const createAdmissionController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  if (!collegeId) throw new AppError('College context required', 400, 'COLLEGE_REQUIRED');

  const count = await AdmissionApplication.countDocuments({ collegeId });
  const applicationNumber = `APP${new Date().getFullYear()}${String(count + 1).padStart(4, '0')}`;
  const meritScore = req.body.entranceScore
    ? Number((0.6 * Number(req.body.qualifyingPercentage) + 0.4 * Number(req.body.entranceScore)).toFixed(2))
    : Number(req.body.qualifyingPercentage);

  const appDoc = await AdmissionApplication.create({
    ...req.body,
    collegeId,
    applicationNumber,
    meritScore,
    stage: req.body.stage || ADMISSION_STAGES.APPLIED,
  });

  await logAudit({
    req,
    action: 'create',
    module: 'admissions',
    resourceType: 'AdmissionApplication',
    resourceId: appDoc._id,
    description: `Created admission application ${applicationNumber} for ${appDoc.applicantName}`,
  });

  sendResponse(res, { statusCode: 201, message: `Application ${applicationNumber} created`, data: appDoc });
});

export const updateAdmissionStageController = asyncHandler(async (req, res) => {
  const appDoc = await AdmissionApplication.findById(req.params.id);
  assertResourceOwnership(req.user, appDoc);

  if (appDoc.stage === ADMISSION_STAGES.CONFIRMED) {
    throw new AppError('Confirmed admissions cannot be reverted via stage edit', 400, 'ALREADY_CONFIRMED');
  }

  if (req.body.stage) appDoc.stage = req.body.stage;
  if (typeof req.body.documentVerified === 'boolean') appDoc.documentVerified = req.body.documentVerified;
  if (req.body.verificationNotes !== undefined) appDoc.verificationNotes = req.body.verificationNotes;
  appDoc.reviewedBy = req.user._id;
  await appDoc.save();

  await logAudit({
    req,
    action: 'update',
    module: 'admissions',
    resourceType: 'AdmissionApplication',
    resourceId: appDoc._id,
    description: `Updated ${appDoc.applicationNumber} to stage ${appDoc.stage}`,
  });

  sendResponse(res, { message: 'Application updated', data: appDoc });
});

export const confirmAdmissionController = asyncHandler(async (req, res) => {
  const appDoc = await AdmissionApplication.findById(req.params.id);
  assertResourceOwnership(req.user, appDoc);

  if (appDoc.stage === ADMISSION_STAGES.CONFIRMED && appDoc.convertedStudentId) {
    throw new AppError('Admission already confirmed', 400, 'ALREADY_CONFIRMED');
  }

  const existingUser = await User.findOne({ email: appDoc.email.toLowerCase() });
  if (existingUser) {
    throw new AppError('A user account with applicant email already exists', 409, 'EMAIL_EXISTS');
  }

  const studentRole = await Role.findOne({ key: ROLES.STUDENT });
  const passwordHash = await bcrypt.hash('Student@123', env.bcryptRounds);

  const student = await runInTransaction(async (session) => {
    const count = await Student.countDocuments({ collegeId: appDoc.collegeId }).session(session || null);
    const admissionNumber = `ADM${new Date().getFullYear()}${String(count + 1).padStart(4, '0')}`;

    const [user] = await User.create(
      [
        {
          name: appDoc.applicantName,
          email: appDoc.email,
          passwordHash,
          phone: appDoc.phone,
          roleId: studentRole._id,
          roleKey: ROLES.STUDENT,
          collegeId: appDoc.collegeId,
          departmentId: appDoc.departmentId,
          mustChangePassword: true,
        },
      ],
      session ? { session } : {}
    );

    const [createdStudent] = await Student.create(
      [
        {
          collegeId: appDoc.collegeId,
          userId: user._id,
          admissionNumber,
          rollNumber: admissionNumber,
          name: appDoc.applicantName,
          email: appDoc.email,
          phone: appDoc.phone,
          gender: appDoc.gender,
          dateOfBirth: appDoc.dateOfBirth,
          departmentId: appDoc.departmentId,
          courseId: appDoc.courseId,
          academicYearId: appDoc.academicYearId,
          semesterNumber: 1,
          guardian: {
            name: appDoc.guardianName,
            relation: 'Guardian',
            phone: appDoc.guardianPhone,
          },
          address: {
            street: 'Campus Admissions',
            city: appDoc.city,
            state: appDoc.state,
            postalCode: '560001',
          },
        },
      ],
      session ? { session } : {}
    );

    await Enrollment.create(
      [
        {
          collegeId: appDoc.collegeId,
          studentId: createdStudent._id,
          academicYearId: appDoc.academicYearId,
          departmentId: appDoc.departmentId,
          courseId: appDoc.courseId,
          semesterNumber: 1,
        },
      ],
      session ? { session } : {}
    );

    appDoc.stage = ADMISSION_STAGES.CONFIRMED;
    appDoc.documentVerified = true;
    appDoc.convertedStudentId = createdStudent._id;
    appDoc.reviewedBy = req.user._id;
    await appDoc.save(session ? { session } : {});

    return createdStudent;
  });

  await logAudit({
    req,
    action: 'approve',
    module: 'admissions',
    resourceType: 'AdmissionApplication',
    resourceId: appDoc._id,
    description: `Confirmed admission ${appDoc.applicationNumber} -> Student ${student.admissionNumber}`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: `Admission confirmed (${student.admissionNumber})`,
    data: { application: appDoc, student },
  });
});

export const getMeritListController = asyncHandler(async (req, res) => {
  const { courseId = '', departmentId = '' } = req.query;
  const filter = buildScopeFilter(req.user, { studentField: null, staffField: null, ownerField: null });
  filter.stage = { $in: [ADMISSION_STAGES.DOC_VERIFICATION, ADMISSION_STAGES.MERIT_LISTED, ADMISSION_STAGES.APPROVED, ADMISSION_STAGES.CONFIRMED] };
  if (courseId) filter.courseId = courseId;
  if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;

  const list = await AdmissionApplication.find(filter)
    .populate('departmentId', 'name code')
    .populate('courseId', 'name code')
    .sort({ meritScore: -1 })
    .limit(100)
    .lean();

  const ranked = list.map((item, idx) => ({ ...item, meritRank: idx + 1 }));
  sendResponse(res, { message: 'Merit list generated', data: ranked });
});

export const getAdmissionAnalyticsController = asyncHandler(async (req, res) => {
  const match = {};
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    match.collegeId = new mongoose.Types.ObjectId(req.user.collegeId);
  }
  if (req.user.roleKey === ROLES.HOD && req.user.departmentId) {
    match.departmentId = new mongoose.Types.ObjectId(req.user.departmentId);
  }

  const [byStage, bySource, totals] = await Promise.all([
    AdmissionApplication.aggregate([
      { $match: match },
      { $group: { _id: '$stage', count: { $sum: 1 } } },
    ]),
    AdmissionApplication.aggregate([
      { $match: match },
      { $group: { _id: '$leadSource', count: { $sum: 1 } } },
    ]),
    AdmissionApplication.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          avgMeritScore: { $avg: '$meritScore' },
          confirmed: { $sum: { $cond: [{ $eq: ['$stage', 'confirmed'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const summary = totals[0] || { total: 0, avgMeritScore: 0, confirmed: 0 };
  sendResponse(res, {
    message: 'Admission analytics fetched',
    data: {
      totalApplications: summary.total,
      confirmedCount: summary.confirmed,
      conversionRate: summary.total > 0 ? Number(((summary.confirmed / summary.total) * 100).toFixed(1)) : 0,
      avgMeritScore: Number((summary.avgMeritScore || 0).toFixed(1)),
      byStage: byStage.map((s) => ({ stage: s._id, count: s.count })),
      bySource: bySource.map((s) => ({ source: s._id, count: s.count })),
    },
  });
});
