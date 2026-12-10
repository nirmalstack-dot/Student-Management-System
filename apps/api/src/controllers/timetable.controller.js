import { ROLES } from '@edunexus/constants';
import { Timetable } from '../models/Timetable.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const listTimetableController = asyncHandler(async (req, res) => {
  const { sectionId = '', staffId = '', departmentId = '', dayOfWeek = '' } = req.query;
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
  if (dayOfWeek) filter.dayOfWeek = dayOfWeek;

  const slots = await Timetable.find(filter)
    .populate('departmentId', 'name code')
    .populate('courseId', 'name code')
    .populate('sectionId', 'name')
    .populate('subjectId', 'name code type')
    .populate('staffId', 'name employeeCode')
    .sort({ dayOfWeek: 1, periodNumber: 1 })
    .lean();

  sendResponse(res, { message: 'Timetable fetched', data: slots });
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
  assertResourceOwnership(req.user, slot);
  await slot.deleteOne();
  sendResponse(res, { message: 'Timetable slot removed' });
});
