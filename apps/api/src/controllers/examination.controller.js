import {
  buildPaginationMeta,
  calculateCGPA,
  calculateGradeFromPercentage,
  calculateSGPA,
} from '@edunexus/shared';
import { MARKS_WORKFLOW_STATUS, ROLES } from '@edunexus/constants';
import { runInTransaction } from '../config/db.js';
import { Examination } from '../models/Examination.model.js';
import { Mark } from '../models/Mark.model.js';
import { Result } from '../models/Result.model.js';
import { Subject } from '../models/Subject.model.js';
import { Student } from '../models/Student.model.js';
import { Notification } from '../models/Communication.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';

// ================= EXAMINATIONS =================
export const listExaminationsController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 15,
    search = '',
    departmentId = '',
    courseId = '',
    status = '',
    type = '',
    startDate = '',
    endDate = '',
    sortBy = 'startDate',
    sortOrder = 'desc',
  } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: null,
    staffField: null,
    ownerField: null,
  });

  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?.courseId) {
    filter.courseId = req.user.studentProfile.courseId;
    delete filter.departmentId;
  }
  if (departmentId && req.user.roleKey !== ROLES.HOD && req.user.roleKey !== ROLES.STUDENT) {
    filter.departmentId = departmentId;
  }
  if (courseId) filter.courseId = courseId;
  if (status) filter.status = status;
  if (type) filter.type = type;

  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.startDate = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    filter.$or = [{ name: regex }, { code: regex }];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['startDate', 'endDate', 'name', 'code', 'type', 'semesterNumber', 'status', 'createdAt'],
    defaultSort: { startDate: -1 },
  });

  const [exams, total] = await Promise.all([
    Examination.find(filter)
      .populate('courseId', 'name code')
      .populate('departmentId', 'name code')
      .populate('academicYearId', 'name')
      .populate('schedules.subjectId', 'name code')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Examination.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Examinations fetched',
    data: exams,
    meta: toMeta(total),
  });
});

export const createExaminationController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  if (!collegeId) throw new AppError('College context required', 400, 'COLLEGE_REQUIRED');

  const exam = await Examination.create({
    ...req.body,
    departmentId: req.body.departmentId || null,
    semesterId: req.body.semesterId || null,
    collegeId,
    createdBy: req.user._id,
  });

  await logAudit({
    req,
    action: 'create',
    module: 'examinations',
    resourceType: 'Examination',
    resourceId: exam._id,
    description: `Scheduled examination ${exam.name} (${exam.code})`,
  });

  sendResponse(res, { statusCode: 201, message: 'Examination created', data: exam });
});

export const updateExaminationController = asyncHandler(async (req, res) => {
  const exam = await Examination.findById(req.params.id);
  if (!exam) throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
  assertResourceOwnership(req.user, exam);
  Object.assign(exam, req.body);
  await exam.save();
  sendResponse(res, { message: 'Examination updated', data: exam });
});

export const deleteExaminationController = asyncHandler(async (req, res) => {
  const exam = await Examination.findById(req.params.id);
  if (!exam) throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
  assertResourceOwnership(req.user, exam);

  const marksCount = await Mark.countDocuments({ examinationId: exam._id });
  if (marksCount > 0) {
    throw new AppError(
      'Cannot delete an examination that already has entered or published marks.',
      400,
      'EXAM_HAS_MARKS'
    );
  }
  await exam.deleteOne();
  await logAudit({
    req,
    action: 'delete',
    module: 'examinations',
    resourceType: 'Examination',
    resourceId: exam._id,
    description: `Deleted examination ${exam.name} (${exam.code})`,
  });
  sendResponse(res, { message: 'Examination deleted' });
});

// ================= MARKS ENTRY & VERIFICATION =================
export const listMarksController = asyncHandler(async (req, res) => {
  const { examinationId = '', subjectId = '', workflowStatus = '', departmentId = '' } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    staffField: null,
  });

  if (req.user.roleKey === ROLES.STUDENT) {
    filter.workflowStatus = MARKS_WORKFLOW_STATUS.PUBLISHED;
  }
  if (examinationId) filter.examinationId = examinationId;
  if (subjectId) filter.subjectId = subjectId;
  if (workflowStatus && req.user.roleKey !== ROLES.STUDENT) filter.workflowStatus = workflowStatus;
  if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;

  const marks = await Mark.find(filter)
    .populate('studentId', 'name admissionNumber rollNumber')
    .populate('subjectId', 'name code credits maxInternalMarks maxExternalMarks passingMarks')
    .populate('examinationId', 'name code type')
    .sort({ createdAt: -1 })
    .lean();

  sendResponse(res, { message: 'Marks fetched', data: marks });
});

export const enterMarksController = asyncHandler(async (req, res) => {
  const { examinationId, subjectId, entries } = req.body;
  const exam = await Examination.findById(examinationId);
  const subject = await Subject.findById(subjectId);
  if (!exam || !subject) throw new AppError('Examination or Subject not found', 404, 'NOT_FOUND');

  assertResourceOwnership(req.user, exam);

  if (
    req.user.roleKey === ROLES.STAFF &&
    subject.assignedStaffId &&
    req.user.staffProfile?._id &&
    String(subject.assignedStaffId) !== String(req.user.staffProfile._id)
  ) {
    throw new AppError('Forbidden: subject is not assigned to you', 403, 'STAFF_SCOPE_FORBIDDEN');
  }

  const maxInternal = subject.maxInternalMarks ?? 30;
  const maxExternal = subject.maxExternalMarks ?? 70;
  const maxMarks = maxInternal + maxExternal;
  const passingMarks = subject.passingMarks ?? 40;

  const results = [];
  for (const entry of entries) {
    if (entry.internalMarks > maxInternal || entry.externalMarks > maxExternal) {
      throw new AppError(
        `Marks exceed maximum allowed (${maxInternal} internal / ${maxExternal} external)`,
        400,
        'MARKS_EXCEED_MAX'
      );
    }

    const totalMarks = entry.isAbsent ? 0 : Number(entry.internalMarks) + Number(entry.externalMarks);
    const percentage = maxMarks > 0 ? (totalMarks / maxMarks) * 100 : 0;
    const passed = !entry.isAbsent && totalMarks >= passingMarks;
    const band = passed
      ? calculateGradeFromPercentage(percentage)
      : { grade: 'F', gradePoints: 0 };

    const existing = await Mark.findOne({ examinationId, subjectId, studentId: entry.studentId });
    if (existing && existing.workflowStatus === MARKS_WORKFLOW_STATUS.PUBLISHED) {
      throw new AppError('Published marks cannot be directly overwritten; submit a correction request.', 400, 'MARKS_LOCKED');
    }

    const doc = await Mark.findOneAndUpdate(
      { examinationId, subjectId, studentId: entry.studentId },
      {
        collegeId: exam.collegeId,
        examinationId,
        departmentId: subject.departmentId,
        courseId: subject.courseId,
        subjectId,
        studentId: entry.studentId,
        internalMarks: entry.internalMarks,
        externalMarks: entry.externalMarks,
        totalMarks,
        maxMarks,
        passingMarks,
        isAbsent: Boolean(entry.isAbsent),
        grade: band.grade,
        gradePoints: band.gradePoints,
        passed,
        remarks: entry.remarks || '',
        workflowStatus: MARKS_WORKFLOW_STATUS.SUBMITTED,
        enteredBy: req.user._id,
      },
      { upsert: true, new: true }
    );
    results.push(doc);
  }

  await logAudit({
    req,
    action: 'create',
    module: 'marks',
    resourceType: 'Mark',
    description: `Entered marks for ${results.length} students in ${subject.code} (${exam.code})`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: `Marks submitted for ${results.length} students`,
    data: results,
  });
});

export const verifyMarksController = asyncHandler(async (req, res) => {
  const { markIds = [], decision = 'approve', remarks = '' } = req.body;
  if (!markIds.length) throw new AppError('Select at least one mark entry', 400, 'MARKS_REQUIRED');

  const nextStatus =
    decision === 'reject' ? MARKS_WORKFLOW_STATUS.REJECTED : MARKS_WORKFLOW_STATUS.HOD_VERIFIED;

  const filter = { _id: { $in: markIds } };
  if (req.user.roleKey === ROLES.HOD) {
    filter.departmentId = req.user.departmentId;
  } else if (req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }

  const updateRes = await Mark.updateMany(filter, {
    workflowStatus: nextStatus,
    verifiedBy: req.user._id,
    verifiedAt: new Date(),
    ...(remarks ? { remarks } : {}),
  });

  await logAudit({
    req,
    action: decision === 'reject' ? 'reject' : 'approve',
    module: 'marks',
    resourceType: 'Mark',
    description: `HOD ${decision}d ${updateRes.modifiedCount} mark records`,
  });

  sendResponse(res, {
    message: `Marks ${decision === 'reject' ? 'rejected' : 'verified by HOD'}`,
    data: updateRes,
  });
});

export const requestMarkCorrectionController = asyncHandler(async (req, res) => {
  const mark = await Mark.findById(req.params.id);
  assertResourceOwnership(req.user, mark);

  mark.workflowStatus = MARKS_WORKFLOW_STATUS.CORRECTION_REQUESTED;
  mark.correctionRequest = {
    requestedBy: req.user._id,
    reason: req.body.reason || 'Marks review requested',
    proposedInternal: req.body.proposedInternal ?? null,
    proposedExternal: req.body.proposedExternal ?? null,
    requestedAt: new Date(),
  };
  await mark.save();

  sendResponse(res, { message: 'Marks correction request logged', data: mark });
});

// ================= RESULTS APPROVAL & PUBLICATION =================
export const publishResultsController = asyncHandler(async (req, res) => {
  const { examinationId } = req.body;
  const exam = await Examination.findById(examinationId);
  assertResourceOwnership(req.user, exam);

  const marks = await Mark.find({
    examinationId: exam._id,
    workflowStatus: {
      $in: [
        MARKS_WORKFLOW_STATUS.HOD_VERIFIED,
        MARKS_WORKFLOW_STATUS.APPROVED,
        MARKS_WORKFLOW_STATUS.SUBMITTED,
      ],
    },
  })
    .populate('subjectId', 'name code credits maxInternalMarks maxExternalMarks passingMarks')
    .lean();

  if (!marks.length) {
    throw new AppError('No verified/submitted marks found to publish', 400, 'NO_MARKS_TO_PUBLISH');
  }

  // Group marks by student
  const byStudent = new Map();
  for (const m of marks) {
    const sid = String(m.studentId);
    if (!byStudent.has(sid)) byStudent.set(sid, []);
    byStudent.get(sid).push(m);
  }

  const publishedResults = await runInTransaction(async (session) => {
    const out = [];
    for (const [studentId, studentMarks] of byStudent.entries()) {
      const student = await Student.findById(studentId).session(session || null);
      if (!student) continue;

      const sgpaCalc = calculateSGPA(
        studentMarks.map((m) => ({
          subjectId: m.subjectId?._id || m.subjectId,
          subjectCode: m.subjectId?.code || 'SUB',
          subjectName: m.subjectId?.name || 'Subject',
          credits: m.subjectId?.credits || 4,
          internalMarks: m.internalMarks,
          externalMarks: m.externalMarks,
          totalMarks: m.totalMarks,
          maxMarks: m.maxMarks,
          passingMarks: m.passingMarks,
          isAbsent: m.isAbsent,
        }))
      );

      const priorResults = await Result.find({
        studentId: student._id,
        isPublished: true,
        examinationId: { $ne: exam._id },
      })
        .session(session || null)
        .lean();

      const cgpa = calculateCGPA([
        ...priorResults,
        { totalCredits: sgpaCalc.totalCredits, sgpa: sgpaCalc.sgpa },
      ]);

      const resDoc = await Result.findOneAndUpdate(
        { examinationId: exam._id, studentId: student._id },
        {
          collegeId: exam.collegeId,
          examinationId: exam._id,
          academicYearId: exam.academicYearId,
          departmentId: student.departmentId,
          courseId: exam.courseId,
          semesterNumber: exam.semesterNumber,
          studentId: student._id,
          subjects: sgpaCalc.subjects,
          totalCredits: sgpaCalc.totalCredits,
          sgpa: sgpaCalc.sgpa,
          cgpa,
          resultStatus: sgpaCalc.resultStatus,
          isPublished: true,
          publishedBy: req.user._id,
          publishedAt: new Date(),
        },
        { upsert: true, new: true, ...(session ? { session } : {}) }
      );
      out.push(resDoc);

      await Notification.create(
        [
          {
            collegeId: exam.collegeId,
            userId: student.userId,
            title: `Results Published: ${exam.name}`,
            message: `Your SGPA is ${sgpaCalc.sgpa} and CGPA is ${cgpa} (${sgpaCalc.resultStatus.toUpperCase()}).`,
            category: 'result',
            link: '/results',
          },
        ],
        session ? { session } : {}
      );
    }

    await Mark.updateMany(
      { examinationId: exam._id },
      {
        workflowStatus: MARKS_WORKFLOW_STATUS.PUBLISHED,
        approvedBy: req.user._id,
        approvedAt: new Date(),
      },
      session ? { session } : {}
    );

    exam.status = 'published';
    await exam.save(session ? { session } : {});

    return out;
  });

  await logAudit({
    req,
    action: 'approve',
    module: 'results',
    resourceType: 'Examination',
    resourceId: exam._id,
    description: `Published results for ${exam.name} (${publishedResults.length} students)`,
  });

  sendResponse(res, {
    message: `Results published for ${publishedResults.length} students`,
    data: publishedResults,
  });
});

export const listResultsController = asyncHandler(async (req, res) => {
  const { examinationId = '', departmentId = '', studentId = '' } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    staffField: null,
  });

  if (req.user.roleKey === ROLES.STUDENT) {
    filter.isPublished = true;
  }
  if (examinationId) filter.examinationId = examinationId;
  if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;
  if (studentId && req.user.roleKey !== ROLES.STUDENT) filter.studentId = studentId;

  const results = await Result.find(filter)
    .populate('studentId', 'name admissionNumber rollNumber')
    .populate('examinationId', 'name code type semesterNumber')
    .populate('courseId', 'name code')
    .populate('departmentId', 'name code')
    .sort({ createdAt: -1 })
    .lean();

  sendResponse(res, { message: 'Results fetched', data: results });
});
