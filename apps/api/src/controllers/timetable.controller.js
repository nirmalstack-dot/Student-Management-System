import mongoose from 'mongoose';
import { buildPaginationMeta } from '@edunexus/shared';
import { DAYS_OF_WEEK, ROLES } from '@edunexus/constants';
import { Timetable } from '../models/Timetable.model.js';
import { Subject } from '../models/Subject.model.js';
import { Staff } from '../models/Staff.model.js';
import { Section } from '../models/Section.model.js';
import { Department } from '../models/Department.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex } from '../utils/listQuery.js';

const toObjectId = (val) => {
  if (!val) return null;
  if (val instanceof mongoose.Types.ObjectId) return val;
  return mongoose.Types.ObjectId.isValid(val) ? new mongoose.Types.ObjectId(String(val)) : null;
};

const OBJECT_ID_FILTER_KEYS = [
  'collegeId',
  'academicYearId',
  'departmentId',
  'courseId',
  'sectionId',
  'subjectId',
  'staffId',
];

export const listTimetableController = asyncHandler(async (req, res) => {
  const {
    page,
    limit,
    search = '',
    sectionId = '',
    staffId = '',
    departmentId = '',
    subjectId = '',
    academicYearId = '',
    dayOfWeek = '',
    periodNumber = '',
    semesterNumber = '',
    startDate = '',
    endDate = '',
    sortBy = 'dayOfWeek',
    sortOrder = 'asc',
  } = req.query;

  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: false,
    studentField: null,
    ownerField: null,
  });

  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?.sectionId) {
    filter.sectionId = req.user.studentProfile.sectionId;
  } else {
    if (sectionId) filter.sectionId = sectionId;
    if (staffId) filter.staffId = staffId;
  }

  if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;
  if (subjectId) filter.subjectId = subjectId;
  if (academicYearId) filter.academicYearId = academicYearId;
  if (dayOfWeek) filter.dayOfWeek = dayOfWeek;
  if (periodNumber !== '' && !Number.isNaN(Number(periodNumber))) {
    filter.periodNumber = Number(periodNumber);
  }
  if (semesterNumber !== '' && !Number.isNaN(Number(semesterNumber))) {
    filter.semesterNumber = Number(semesterNumber);
  }

  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.createdAt = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    const [matchedSubjects, matchedStaff, matchedSections, matchedDepartments] = await Promise.all([
      Subject.find({ $or: [{ name: regex }, { code: regex }] }).select('_id').lean(),
      Staff.find({ $or: [{ name: regex }, { employeeCode: regex }] }).select('_id').lean(),
      Section.find({ name: regex }).select('_id').lean(),
      Department.find({ $or: [{ name: regex }, { code: regex }] }).select('_id').lean(),
    ]);

    filter.$or = [
      { room: regex },
      ...(matchedSubjects.length ? [{ subjectId: { $in: matchedSubjects.map((s) => s._id) } }] : []),
      ...(matchedStaff.length ? [{ staffId: { $in: matchedStaff.map((s) => s._id) } }] : []),
      ...(matchedSections.length ? [{ sectionId: { $in: matchedSections.map((s) => s._id) } }] : []),
      ...(matchedDepartments.length ? [{ departmentId: { $in: matchedDepartments.map((d) => d._id) } }] : []),
    ];
  }

  for (const key of OBJECT_ID_FILTER_KEYS) {
    if (filter[key]) {
      const oid = toObjectId(filter[key]);
      if (oid) {
        filter[key] = oid;
      } else {
        // Guaranteed empty match for malformed ID filter
        filter[key] = null;
      }
    }
  }

  const hasPaginationParams = page !== undefined || limit !== undefined;
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = hasPaginationParams
    ? Math.min(200, Math.max(1, Number(limit) || 15))
    : 600;
  const skip = (pageNum - 1) * limitNum;

  const dir = sortOrder === 'desc' ? -1 : 1;
  let sortStage = { dayOrder: dir, periodNumber: 1, room: 1 };
  if (sortBy === 'periodNumber') {
    sortStage = { periodNumber: dir, dayOrder: 1, room: 1 };
  } else if (sortBy === 'room') {
    sortStage = { room: dir, dayOrder: 1, periodNumber: 1 };
  } else if (sortBy === 'semesterNumber') {
    sortStage = { semesterNumber: dir, dayOrder: 1, periodNumber: 1 };
  } else if (sortBy === 'createdAt') {
    sortStage = { createdAt: dir, dayOrder: 1, periodNumber: 1 };
  }

  const [agg] = await Timetable.aggregate([
    { $match: filter },
    {
      $addFields: {
        dayOrder: {
          $let: {
            vars: { idx: { $indexOfArray: [DAYS_OF_WEEK, '$dayOfWeek'] } },
            in: { $cond: [{ $lt: ['$$idx', 0] }, 99, '$$idx'] },
          },
        },
      },
    },
    { $sort: sortStage },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limitNum }],
        totalCount: [{ $count: 'count' }],
      },
    },
  ]);

  const rawItems = agg?.items || [];
  const total = agg?.totalCount?.[0]?.count || 0;

  const slots = await Timetable.populate(rawItems, [
    { path: 'departmentId', select: 'name code' },
    { path: 'courseId', select: 'name code' },
    { path: 'sectionId', select: 'name' },
    { path: 'subjectId', select: 'name code type' },
    { path: 'staffId', select: 'name employeeCode' },
  ]);

  sendResponse(res, {
    message: 'Timetable fetched',
    data: slots,
    meta: buildPaginationMeta({ total, page: pageNum, limit: limitNum }),
  });
});

export const createTimetableSlotController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  const { academicYearId, sectionId, dayOfWeek, periodNumber, staffId, room } = req.body;
  const normalizedRoom = room.trim().toUpperCase();

  const [sectionConflict, staffConflict, roomConflict] = await Promise.all([
    Timetable.findOne({ academicYearId, sectionId, dayOfWeek, periodNumber }).lean(),
    Timetable.findOne({ academicYearId, staffId, dayOfWeek, periodNumber }).lean(),
    Timetable.findOne({ collegeId, academicYearId, room: normalizedRoom, dayOfWeek, periodNumber }).lean(),
  ]);

  if (sectionConflict) {
    throw new AppError(
      `Conflict: Section already has a class scheduled on ${dayOfWeek} Period ${periodNumber}`,
      409,
      'SECTION_CONFLICT'
    );
  }
  if (staffConflict) {
    throw new AppError(
      `Conflict: Faculty member is already assigned to another class on ${dayOfWeek} Period ${periodNumber}`,
      409,
      'STAFF_CONFLICT'
    );
  }
  if (roomConflict) {
    throw new AppError(
      `Conflict: Room ${normalizedRoom} is already occupied on ${dayOfWeek} Period ${periodNumber}`,
      409,
      'ROOM_CONFLICT'
    );
  }

  const slot = await Timetable.create({
    ...req.body,
    collegeId,
    room: normalizedRoom,
  });

  await logAudit({
    req,
    action: 'create',
    module: 'timetable',
    resourceType: 'Timetable',
    resourceId: slot._id,
    description: `Scheduled ${dayOfWeek} P${periodNumber} in room ${normalizedRoom}`,
  });

  sendResponse(res, { statusCode: 201, message: 'Timetable slot scheduled', data: slot });
});

export const deleteTimetableSlotController = asyncHandler(async (req, res) => {
  const slot = await Timetable.findById(req.params.id);
  if (!slot) {
    throw new AppError('Timetable slot not found', 404, 'TIMETABLE_SLOT_NOT_FOUND');
  }
  assertResourceOwnership(req.user, slot);
  await slot.deleteOne();
  await logAudit({
    req,
    action: 'delete',
    module: 'timetable',
    resourceType: 'Timetable',
    resourceId: slot._id,
    description: `Removed ${slot.dayOfWeek} P${slot.periodNumber} in room ${slot.room}`,
  });
  sendResponse(res, { message: 'Timetable slot removed' });
});
