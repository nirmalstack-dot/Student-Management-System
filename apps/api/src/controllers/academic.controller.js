import { buildPaginationMeta } from '@edunexus/shared';
import { ROLES } from '@edunexus/constants';
import { AcademicYear } from '../models/AcademicYear.model.js';
import { Department } from '../models/Department.model.js';
import { Course } from '../models/Course.model.js';
import { Semester } from '../models/Semester.model.js';
import { Section } from '../models/Section.model.js';
import { Subject } from '../models/Subject.model.js';
import { Staff } from '../models/Staff.model.js';
import { User } from '../models/User.model.js';
import { Role } from '../models/Role.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';

const resolveCollegeId = (req) =>
  req.body.collegeId || req.user.collegeId || req.query.collegeId;

// ================= ACADEMIC YEARS =================
export const listAcademicYearsController = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }
  const years = await AcademicYear.find(filter).sort({ startDate: -1 }).lean();
  sendResponse(res, { message: 'Academic years fetched', data: years });
});

export const createAcademicYearController = asyncHandler(async (req, res) => {
  const collegeId = resolveCollegeId(req);
  if (!collegeId) throw new AppError('College context required', 400, 'COLLEGE_REQUIRED');

  if (req.body.isCurrent) {
    await AcademicYear.updateMany({ collegeId }, { isCurrent: false });
  }
  const year = await AcademicYear.create({ ...req.body, collegeId });
  await logAudit({
    req,
    action: 'create',
    module: 'academics',
    resourceType: 'AcademicYear',
    resourceId: year._id,
    description: `Created academic year ${year.name}`,
  });
  sendResponse(res, { statusCode: 201, message: 'Academic year created', data: year });
});

export const updateAcademicYearController = asyncHandler(async (req, res) => {
  const year = await AcademicYear.findById(req.params.id);
  assertResourceOwnership(req.user, year);

  if (req.body.isCurrent) {
    await AcademicYear.updateMany({ collegeId: year.collegeId }, { isCurrent: false });
  }
  Object.assign(year, req.body);
  await year.save();
  sendResponse(res, { message: 'Academic year updated', data: year });
});

// ================= DEPARTMENTS =================
export const listDepartmentsController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    search = '',
    status = '',
    startDate = '',
    endDate = '',
    sortBy = 'name',
    sortOrder = 'asc',
  } = req.query;
  const filter = buildScopeFilter(req.user, {
    departmentField: req.user.roleKey === ROLES.HOD ? '_id' : null,
    staffField: null,
    studentField: null,
    ownerField: null,
  });

  if (status) filter.status = status;
  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.createdAt = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    filter.$or = [{ name: regex }, { code: regex }, { description: regex }];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['name', 'code', 'establishedYear', 'status', 'createdAt'],
    defaultSort: { name: 1 },
  });

  const [departments, total] = await Promise.all([
    Department.find(filter)
      .populate('hodId', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Department.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Departments fetched',
    data: departments,
    meta: toMeta(total),
  });
});

export const createDepartmentController = asyncHandler(async (req, res) => {
  const collegeId = resolveCollegeId(req);
  if (!collegeId) throw new AppError('College context required', 400, 'COLLEGE_REQUIRED');

  const dept = await Department.create({
    ...req.body,
    hodId: req.body.hodId || null,
    collegeId,
  });

  if (dept.hodId) {
    const hodRole = await Role.findOne({ key: ROLES.HOD });
    await User.findByIdAndUpdate(dept.hodId, {
      departmentId: dept._id,
      ...(hodRole ? { roleId: hodRole._id, roleKey: ROLES.HOD } : {}),
    });
  }

  await logAudit({
    req,
    action: 'create',
    module: 'departments',
    resourceType: 'Department',
    resourceId: dept._id,
    description: `Created department ${dept.name} (${dept.code})`,
  });

  sendResponse(res, { statusCode: 201, message: 'Department created', data: dept });
});

export const updateDepartmentController = asyncHandler(async (req, res) => {
  const dept = await Department.findById(req.params.id);
  assertResourceOwnership(req.user, dept, {});

  Object.assign(dept, {
    ...req.body,
    hodId: req.body.hodId === '' ? null : req.body.hodId ?? dept.hodId,
  });
  await dept.save();

  if (req.body.hodId) {
    const hodRole = await Role.findOne({ key: ROLES.HOD });
    await User.findByIdAndUpdate(req.body.hodId, {
      departmentId: dept._id,
      ...(hodRole ? { roleId: hodRole._id, roleKey: ROLES.HOD } : {}),
    });
  }

  await logAudit({
    req,
    action: 'update',
    module: 'departments',
    resourceType: 'Department',
    resourceId: dept._id,
    description: `Updated department ${dept.name}`,
  });

  sendResponse(res, { message: 'Department updated', data: dept });
});

export const deleteDepartmentController = asyncHandler(async (req, res) => {
  const dept = await Department.findById(req.params.id);
  if (!dept) throw new AppError('Department not found', 404, 'DEPARTMENT_NOT_FOUND');
  assertResourceOwnership(req.user, dept, {});

  dept.status = 'inactive';
  await dept.save();

  await logAudit({
    req,
    action: 'delete',
    module: 'departments',
    resourceType: 'Department',
    resourceId: dept._id,
    description: `Deactivated department ${dept.name} (${dept.code})`,
  });

  sendResponse(res, { message: `Department ${dept.code} deactivated`, data: dept });
});

// ================= COURSES =================
export const listCoursesController = asyncHandler(async (req, res) => {
  const { page = 1, limit = 25, departmentId = '', search = '' } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: null,
    ownerField: null,
  });
  if (departmentId) filter.departmentId = departmentId;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [courses, total] = await Promise.all([
    Course.find(filter)
      .populate('departmentId', 'name code')
      .sort({ name: 1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    Course.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Courses fetched',
    data: courses,
    meta: buildPaginationMeta({ total, page, limit }),
  });
});

export const createCourseController = asyncHandler(async (req, res) => {
  const collegeId = resolveCollegeId(req);
  const course = await Course.create({ ...req.body, collegeId });
  await logAudit({
    req,
    action: 'create',
    module: 'academics',
    resourceType: 'Course',
    resourceId: course._id,
    description: `Created course ${course.name} (${course.code})`,
  });
  sendResponse(res, { statusCode: 201, message: 'Course created', data: course });
});

export const updateCourseController = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  assertResourceOwnership(req.user, course);
  Object.assign(course, req.body);
  await course.save();
  sendResponse(res, { message: 'Course updated', data: course });
});

// ================= SEMESTERS =================
export const listSemestersController = asyncHandler(async (req, res) => {
  const { courseId = '', academicYearId = '' } = req.query;
  const filter = {};
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }
  if (courseId) filter.courseId = courseId;
  if (academicYearId) filter.academicYearId = academicYearId;

  const semesters = await Semester.find(filter)
    .populate('courseId', 'name code')
    .populate('academicYearId', 'name')
    .sort({ number: 1 })
    .lean();
  sendResponse(res, { message: 'Semesters fetched', data: semesters });
});

export const createSemesterController = asyncHandler(async (req, res) => {
  const collegeId = resolveCollegeId(req);
  const semester = await Semester.create({ ...req.body, collegeId });
  sendResponse(res, { statusCode: 201, message: 'Semester created', data: semester });
});

// ================= SECTIONS =================
export const listSectionsController = asyncHandler(async (req, res) => {
  const { courseId = '', departmentId = '', semesterId = '' } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: null,
    ownerField: null,
  });
  if (courseId) filter.courseId = courseId;
  if (departmentId) filter.departmentId = departmentId;
  if (semesterId) filter.semesterId = semesterId;

  const sections = await Section.find(filter)
    .populate('courseId', 'name code')
    .populate('departmentId', 'name code')
    .populate('semesterId', 'name number')
    .populate('classAdvisorId', 'name employeeCode')
    .sort({ name: 1 })
    .lean();

  sendResponse(res, { message: 'Sections fetched', data: sections });
});

export const createSectionController = asyncHandler(async (req, res) => {
  const collegeId = resolveCollegeId(req);
  const section = await Section.create({
    ...req.body,
    classAdvisorId: req.body.classAdvisorId || null,
    collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Section created', data: section });
});

// ================= SUBJECTS =================
export const listSubjectsController = asyncHandler(async (req, res) => {
  const { courseId = '', departmentId = '', semesterNumber = '', search = '' } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: null,
    ownerField: null,
  });
  if (courseId) filter.courseId = courseId;
  if (departmentId) filter.departmentId = departmentId;
  if (semesterNumber) filter.semesterNumber = Number(semesterNumber);
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
    ];
  }

  const subjects = await Subject.find(filter)
    .populate('departmentId', 'name code')
    .populate('courseId', 'name code')
    .populate('assignedStaffId', 'name employeeCode email')
    .sort({ semesterNumber: 1, code: 1 })
    .lean();

  sendResponse(res, { message: 'Subjects fetched', data: subjects });
});

export const createSubjectController = asyncHandler(async (req, res) => {
  const collegeId = resolveCollegeId(req);
  const subject = await Subject.create({
    ...req.body,
    assignedStaffId: req.body.assignedStaffId || null,
    collegeId,
  });

  if (subject.assignedStaffId) {
    await Staff.findByIdAndUpdate(subject.assignedStaffId, {
      $addToSet: { assignedSubjectIds: subject._id },
    });
  }

  sendResponse(res, { statusCode: 201, message: 'Subject created', data: subject });
});

export const assignSubjectStaffController = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  assertResourceOwnership(req.user, subject);

  const previousStaffId = subject.assignedStaffId;
  const nextStaffId = req.body.staffId || null;

  if (previousStaffId && String(previousStaffId) !== String(nextStaffId)) {
    await Staff.findByIdAndUpdate(previousStaffId, {
      $pull: { assignedSubjectIds: subject._id },
    });
  }

  subject.assignedStaffId = nextStaffId;
  await subject.save();

  if (nextStaffId) {
    await Staff.findByIdAndUpdate(nextStaffId, {
      $addToSet: { assignedSubjectIds: subject._id },
    });
  }

  await logAudit({
    req,
    action: 'assign',
    module: 'academics',
    resourceType: 'Subject',
    resourceId: subject._id,
    description: `Assigned staff ${nextStaffId || 'none'} to subject ${subject.code}`,
  });

  sendResponse(res, { message: 'Subject staff allocation updated', data: subject });
});

export const updateSubjectController = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw new AppError('Subject not found', 404, 'SUBJECT_NOT_FOUND');
  assertResourceOwnership(req.user, subject);
  Object.assign(subject, req.body);
  await subject.save();
  sendResponse(res, { message: 'Subject updated', data: subject });
});
