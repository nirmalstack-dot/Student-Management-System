import bcrypt from 'bcryptjs';
import { ROLES } from '@edunexus/constants';
import { env } from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import { Staff } from '../models/Staff.model.js';
import { User } from '../models/User.model.js';
import { Role } from '../models/Role.model.js';
import { Subject } from '../models/Subject.model.js';
import { Timetable } from '../models/Timetable.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';

async function generateEmployeeCode(collegeId, session) {
  const year = new Date().getFullYear();
  const count = await Staff.countDocuments({ collegeId }).session(session || null);
  return `EMP${year}${String(count + 1).padStart(4, '0')}`;
}

export const listStaffController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 15,
    search = '',
    departmentId = '',
    status = '',
    startDate = '',
    endDate = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: null,
    ownerField: null,
  });

  if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;
  if (status) filter.status = status;

  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.joiningDate = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    filter.$or = [
      { name: regex },
      { employeeCode: regex },
      { designation: regex },
      { email: regex },
    ];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['createdAt', 'joiningDate', 'name', 'employeeCode', 'designation', 'experienceYears', 'status'],
    defaultSort: { createdAt: -1 },
  });

  const [staff, total] = await Promise.all([
    Staff.find(filter)
      .populate('departmentId', 'name code')
      .populate('assignedSubjectIds', 'name code semesterNumber')
      .populate('assignedSectionIds', 'name')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Staff.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Staff fetched',
    data: staff,
    meta: toMeta(total),
  });
});

export const createStaffController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  if (!collegeId) throw new AppError('College context required', 400, 'COLLEGE_REQUIRED');

  const existingUser = await User.findOne({ email: req.body.email.toLowerCase() });
  if (existingUser) throw new AppError('Email already registered', 409, 'EMAIL_EXISTS');

  const targetRoleKey = req.body.roleKey || ROLES.STAFF;
  const role = await Role.findOne({ key: targetRoleKey });
  if (!role) throw new AppError('Role not found', 404, 'ROLE_NOT_FOUND');

  const passwordHash = await bcrypt.hash(req.body.password || 'Staff@123', env.bcryptRounds);

  const created = await runInTransaction(async (session) => {
    const employeeCode = await generateEmployeeCode(collegeId, session);
    const [user] = await User.create(
      [
        {
          name: req.body.name,
          email: req.body.email.toLowerCase(),
          passwordHash,
          phone: req.body.phone,
          roleId: role._id,
          roleKey: role.key,
          collegeId,
          departmentId: req.body.departmentId,
          mustChangePassword: !req.body.password,
        },
      ],
      session ? { session } : {}
    );

    const [staff] = await Staff.create(
      [
        {
          ...req.body,
          collegeId,
          userId: user._id,
          employeeCode,
        },
      ],
      session ? { session } : {}
    );

    return staff;
  });

  await logAudit({
    req,
    action: 'create',
    module: 'staff',
    resourceType: 'Staff',
    resourceId: created._id,
    description: `Registered staff ${created.name} (${created.employeeCode})`,
  });

  sendResponse(res, { statusCode: 201, message: 'Staff registered successfully', data: created });
});

export const getStaffController = asyncHandler(async (req, res) => {
  const staff = await Staff.findById(req.params.id)
    .populate('departmentId', 'name code')
    .populate('assignedSubjectIds', 'name code credits semesterNumber')
    .populate('assignedSectionIds', 'name')
    .lean();

  assertResourceOwnership(req.user, staff);

  const timetableSlots = await Timetable.find({ staffId: staff._id })
    .populate('subjectId', 'name code')
    .populate('sectionId', 'name')
    .lean();

  sendResponse(res, {
    message: 'Staff details fetched',
    data: {
      staff,
      workload: {
        assignedSubjectsCount: staff.assignedSubjectIds?.length || 0,
        weeklyScheduledHours: timetableSlots.length,
        maxWeeklyHours: staff.maxWeeklyHours,
      },
      timetableSlots,
    },
  });
});

export const updateStaffController = asyncHandler(async (req, res) => {
  const staff = await Staff.findById(req.params.id);
  assertResourceOwnership(req.user, staff);

  Object.assign(staff, req.body);
  await staff.save();

  await User.findByIdAndUpdate(staff.userId, {
    name: staff.name,
    phone: staff.phone,
    departmentId: staff.departmentId,
  });

  sendResponse(res, { message: 'Staff profile updated', data: staff });
});

export const assignStaffWorkloadController = asyncHandler(async (req, res) => {
  const staff = await Staff.findById(req.params.id);
  assertResourceOwnership(req.user, staff);

  const { subjectIds = [], sectionIds = [] } = req.body;
  staff.assignedSubjectIds = subjectIds;
  staff.assignedSectionIds = sectionIds;
  await staff.save();

  await Subject.updateMany(
    { assignedStaffId: staff._id, _id: { $nin: subjectIds } },
    { assignedStaffId: null }
  );
  if (subjectIds.length > 0) {
    await Subject.updateMany({ _id: { $in: subjectIds } }, { assignedStaffId: staff._id });
  }

  await logAudit({
    req,
    action: 'assign',
    module: 'staff',
    resourceType: 'Staff',
    resourceId: staff._id,
    description: `Allocated ${subjectIds.length} subjects and ${sectionIds.length} sections to ${staff.employeeCode}`,
  });

  sendResponse(res, { message: 'Staff workload updated', data: staff });
});

export const deleteStaffController = asyncHandler(async (req, res) => {
  const staff = await Staff.findById(req.params.id);
  if (!staff) throw new AppError('Staff profile not found', 404, 'STAFF_NOT_FOUND');
  assertResourceOwnership(req.user, staff);

  staff.status = 'resigned';
  await staff.save();

  if (staff.userId) {
    await User.findByIdAndUpdate(staff.userId, { isActive: false });
  }

  await logAudit({
    req,
    action: 'delete',
    module: 'staff',
    resourceType: 'Staff',
    resourceId: staff._id,
    description: `Deactivated staff profile ${staff.employeeCode} (${staff.name})`,
  });

  sendResponse(res, { message: `Staff ${staff.employeeCode} archived`, data: staff });
});
