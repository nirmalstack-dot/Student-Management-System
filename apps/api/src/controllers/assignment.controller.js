import { ROLES } from '@edunexus/constants';
import { Assignment } from '../models/Assignment.model.js';
import { Submission } from '../models/Submission.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';

export const listAssignmentsController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 15,
    search = '',
    departmentId = '',
    subjectId = '',
    sectionId = '',
    startDate = '',
    endDate = '',
    sortBy = 'dueDate',
    sortOrder = 'asc',
  } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: false,
    studentField: null,
    ownerField: null,
  });

  if (req.user.roleKey === ROLES.STUDENT) {
    if (req.user.studentProfile?.sectionId) {
      filter.sectionId = req.user.studentProfile.sectionId;
    } else if (req.user.studentProfile?.courseId) {
      filter.courseId = req.user.studentProfile.courseId;
    }
  } else {
    if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;
    if (subjectId) filter.subjectId = subjectId;
    if (sectionId) filter.sectionId = sectionId;
  }

  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.dueDate = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    filter.$or = [{ title: regex }, { description: regex }];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['dueDate', 'title', 'maxMarks', 'createdAt'],
    defaultSort: { dueDate: 1 },
  });

  const [assignments, total] = await Promise.all([
    Assignment.find(filter)
      .populate('subjectId', 'name code')
      .populate('sectionId', 'name')
      .populate('staffId', 'name employeeCode')
      .populate('departmentId', 'name code')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Assignment.countDocuments(filter),
  ]);

  let mySubmissionsMap = new Map();
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id) {
    const subs = await Submission.find({
      studentId: req.user.studentProfile._id,
      assignmentId: { $in: assignments.map((a) => a._id) },
    }).lean();
    mySubmissionsMap = new Map(subs.map((s) => [String(s.assignmentId), s]));
  }

  const enriched = assignments.map((a) => ({
    ...a,
    mySubmission: mySubmissionsMap.get(String(a._id)) || null,
  }));

  sendResponse(res, {
    message: 'Assignments fetched',
    data: enriched,
    meta: toMeta(total),
  });
});

export const createAssignmentController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  const staffId = req.user.staffProfile?._id || req.body.staffId;
  if (!staffId) throw new AppError('Staff profile required to publish assignments', 400, 'STAFF_REQUIRED');

  const assignment = await Assignment.create({
    ...req.body,
    collegeId,
    staffId,
    attachmentUrl: req.file ? `/uploads/${req.file.filename}` : '',
  });

  await logAudit({
    req,
    action: 'create',
    module: 'assignments',
    resourceType: 'Assignment',
    resourceId: assignment._id,
    description: `Published assignment: ${assignment.title}`,
  });

  sendResponse(res, { statusCode: 201, message: 'Assignment created', data: assignment });
});

export const submitAssignmentController = asyncHandler(async (req, res) => {
  const studentId = req.user.studentProfile?._id;
  if (!studentId) throw new AppError('Only students can submit assignments', 403, 'STUDENT_ONLY');

  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new AppError('Assignment not found', 404, 'NOT_FOUND');

  const isLate = new Date() > new Date(assignment.dueDate);
  const submission = await Submission.findOneAndUpdate(
    { assignmentId: assignment._id, studentId },
    {
      collegeId: assignment.collegeId,
      assignmentId: assignment._id,
      studentId,
      content: req.body.content || '',
      fileUrl: req.file ? `/uploads/${req.file.filename}` : '',
      fileName: req.file ? req.file.originalname : '',
      submittedAt: new Date(),
      status: isLate ? 'late' : 'submitted',
    },
    { upsert: true, new: true }
  );

  sendResponse(res, { statusCode: 201, message: 'Assignment submitted', data: submission });
});

export const listSubmissionsController = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  assertResourceOwnership(req.user, assignment);

  const submissions = await Submission.find({ assignmentId: assignment._id })
    .populate('studentId', 'name admissionNumber rollNumber')
    .sort({ submittedAt: -1 })
    .lean();

  sendResponse(res, { message: 'Submissions fetched', data: submissions });
});

export const evaluateSubmissionController = asyncHandler(async (req, res) => {
  const submission = await Submission.findById(req.params.subId);
  if (!submission) throw new AppError('Submission not found', 404, 'NOT_FOUND');

  submission.marksObtained = Number(req.body.marksObtained);
  submission.feedback = req.body.feedback || '';
  submission.evaluatedBy = req.user._id;
  submission.evaluatedAt = new Date();
  submission.status = 'evaluated';
  await submission.save();

  sendResponse(res, { message: 'Submission evaluated', data: submission });
});

export const updateAssignmentController = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
  assertResourceOwnership(req.user, assignment);
  Object.assign(assignment, req.body);
  await assignment.save();
  sendResponse(res, { message: 'Assignment updated', data: assignment });
});

export const deleteAssignmentController = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) throw new AppError('Assignment not found', 404, 'NOT_FOUND');
  assertResourceOwnership(req.user, assignment);
  await Submission.deleteMany({ assignmentId: assignment._id });
  await assignment.deleteOne();
  await logAudit({
    req,
    action: 'delete',
    module: 'assignments',
    resourceType: 'Assignment',
    resourceId: assignment._id,
    description: `Deleted assignment: ${assignment.title}`,
  });
  sendResponse(res, { message: 'Assignment deleted' });
});
