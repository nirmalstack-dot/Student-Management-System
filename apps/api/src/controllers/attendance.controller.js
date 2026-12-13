import mongoose from 'mongoose';
import { ATTENDANCE_STATUS, ROLES } from '@edunexus/constants';
import { Attendance } from '../models/Attendance.model.js';
import { Student } from '../models/Student.model.js';
import { Subject } from '../models/Subject.model.js';
import { Notification } from '../models/Communication.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';

function toDateKey(dateVal) {
  const d = new Date(dateVal);
  return d.toISOString().slice(0, 10);
}

export const listAttendanceController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 25,
    search = '',
    date = '',
    startDate = '',
    endDate = '',
    departmentId = '',
    courseId = '',
    sectionId = '',
    subjectId = '',
    studentId = '',
    status = '',
    sortBy = 'date',
    sortOrder = 'desc',
  } = req.query;

  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
  });

  if (departmentId && req.user.roleKey !== ROLES.HOD) filter.departmentId = departmentId;
  if (courseId) filter.courseId = courseId;
  if (sectionId) filter.sectionId = sectionId;
  if (subjectId) filter.subjectId = subjectId;
  if (studentId && req.user.roleKey !== ROLES.STUDENT) filter.studentId = studentId;
  if (status) filter.status = status;

  const dateKeyFilter = buildDateRange({ date, startDate, endDate, isDateKey: true });
  if (dateKeyFilter) filter.dateKey = dateKeyFilter;

  const regex = buildSearchRegex(search);
  if (regex) {
    const [matchedStudents, matchedSubjects] = await Promise.all([
      Student.find({ $or: [{ name: regex }, { admissionNumber: regex }, { rollNumber: regex }] })
        .select('_id')
        .lean(),
      Subject.find({ $or: [{ name: regex }, { code: regex }] }).select('_id').lean(),
    ]);
    const orClauses = [
      ...(matchedStudents.length ? [{ studentId: { $in: matchedStudents.map((s) => s._id) } }] : []),
      ...(matchedSubjects.length ? [{ subjectId: { $in: matchedSubjects.map((s) => s._id) } }] : []),
    ];
    filter.$or = orClauses.length ? orClauses : [{ _id: null }];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['date', 'periodNumber', 'status', 'createdAt'],
    defaultSort: { date: -1, periodNumber: 1 },
  });

  const [records, total] = await Promise.all([
    Attendance.find(filter)
      .populate('studentId', 'name admissionNumber rollNumber')
      .populate('subjectId', 'name code')
      .populate('sectionId', 'name')
      .populate('departmentId', 'name code')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Attendance.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Attendance records fetched',
    data: records,
    meta: toMeta(total),
  });
});

export const bulkMarkAttendanceController = asyncHandler(async (req, res) => {
  const {
    date,
    departmentId,
    courseId,
    sectionId,
    subjectId,
    academicYearId,
    semesterId,
    periodNumber = 1,
    records,
  } = req.body;

  const collegeId = req.user.collegeId || req.body.collegeId;
  if (!collegeId) throw new AppError('College context required', 400, 'COLLEGE_REQUIRED');

  if (
    [ROLES.HOD, ROLES.STAFF].includes(req.user.roleKey) &&
    req.user.departmentId &&
    String(departmentId) !== String(req.user.departmentId)
  ) {
    throw new AppError('Cannot mark attendance outside your department', 403, 'DEPARTMENT_FORBIDDEN');
  }

  const dateObj = new Date(date);
  const dateKey = toDateKey(dateObj);
  const staffId = req.user.staffProfile?._id || null;

  const saved = [];
  for (const item of records) {
    const existing = await Attendance.findOne({
      studentId: item.studentId,
      subjectId,
      dateKey,
      periodNumber,
    });

    if (existing) {
      if (existing.status !== item.status) {
        existing.auditHistory.push({
          previousStatus: existing.status,
          newStatus: item.status,
          changedBy: req.user._id,
          changedByName: req.user.name,
          reason: item.remarks || 'Bulk attendance update',
        });
      }
      existing.status = item.status;
      existing.remarks = item.remarks || existing.remarks;
      existing.markedBy = req.user._id;
      await existing.save();
      saved.push(existing);
    } else {
      const created = await Attendance.create({
        collegeId,
        academicYearId: academicYearId || null,
        departmentId,
        courseId,
        semesterId: semesterId || null,
        sectionId,
        subjectId,
        studentId: item.studentId,
        staffId,
        date: dateObj,
        dateKey,
        periodNumber,
        status: item.status,
        remarks: item.remarks || '',
        approvalStatus: req.user.roleKey === ROLES.STAFF ? 'approved' : 'approved',
        markedBy: req.user._id,
      });
      saved.push(created);
    }
  }

  await logAudit({
    req,
    action: 'create',
    module: 'attendance',
    resourceType: 'Attendance',
    description: `Marked bulk attendance (${saved.length} students) for ${dateKey} period ${periodNumber}`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: `Attendance saved for ${saved.length} students`,
    data: { count: saved.length, dateKey },
  });
});

export const updateAttendanceController = asyncHandler(async (req, res) => {
  const record = await Attendance.findById(req.params.id);
  assertResourceOwnership(req.user, record);

  const { status, remarks = '', reason = 'Manual correction' } = req.body;
  if (!Object.values(ATTENDANCE_STATUS).includes(status)) {
    throw new AppError('Invalid attendance status', 400, 'INVALID_STATUS');
  }

  record.auditHistory.push({
    previousStatus: record.status,
    newStatus: status,
    changedBy: req.user._id,
    changedByName: req.user.name,
    reason,
  });
  record.status = status;
  if (remarks) record.remarks = remarks;
  await record.save();

  await logAudit({
    req,
    action: 'update',
    module: 'attendance',
    resourceType: 'Attendance',
    resourceId: record._id,
    description: `Updated attendance ${record._id} to ${status} (${reason})`,
  });

  sendResponse(res, { message: 'Attendance updated with audit trail', data: record });
});

export const approveAttendanceController = asyncHandler(async (req, res) => {
  const { attendanceIds = [], approvalStatus = 'approved' } = req.body;
  const filter = { _id: { $in: attendanceIds } };
  if (req.user.roleKey === ROLES.HOD) {
    filter.departmentId = req.user.departmentId;
  }

  const result = await Attendance.updateMany(filter, {
    approvalStatus,
    approvedBy: req.user._id,
  });

  sendResponse(res, {
    message: `Updated approval status for ${result.modifiedCount} records`,
    data: result,
  });
});

export const attendanceSummaryController = asyncHandler(async (req, res) => {
  const { departmentId = '', courseId = '', sectionId = '', threshold = 75 } = req.query;
  const match = {};

  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    match.collegeId = new mongoose.Types.ObjectId(req.user.collegeId);
  }
  if (req.user.roleKey === ROLES.HOD && req.user.departmentId) {
    match.departmentId = new mongoose.Types.ObjectId(req.user.departmentId);
  } else if (departmentId) {
    match.departmentId = new mongoose.Types.ObjectId(departmentId);
  }
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id) {
    match.studentId = new mongoose.Types.ObjectId(req.user.studentProfile._id);
  }
  if (courseId) match.courseId = new mongoose.Types.ObjectId(courseId);
  if (sectionId) match.sectionId = new mongoose.Types.ObjectId(sectionId);

  const [bySubject, byStudent] = await Promise.all([
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$subjectId',
          total: { $sum: 1 },
          present: {
            $sum: {
              $cond: [{ $in: ['$status', ['present', 'on_duty']] }, 1, 0],
            },
          },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
        },
      },
      {
        $lookup: {
          from: 'subjects',
          localField: '_id',
          foreignField: '_id',
          as: 'subject',
        },
      },
      { $unwind: { path: '$subject', preserveNullAndEmptyArrays: true } },
    ]),
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$studentId',
          total: { $sum: 1 },
          present: {
            $sum: {
              $cond: [{ $in: ['$status', ['present', 'on_duty']] }, 1, 0],
            },
          },
        },
      },
      {
        $lookup: {
          from: 'students',
          localField: '_id',
          foreignField: '_id',
          as: 'student',
        },
      },
      { $unwind: { path: '$student', preserveNullAndEmptyArrays: true } },
    ]),
  ]);

  const subjectWise = bySubject.map((s) => ({
    subjectId: s._id,
    subjectName: s.subject?.name || 'Unknown',
    subjectCode: s.subject?.code || '',
    total: s.total,
    present: s.present,
    absent: s.absent,
    late: s.late,
    percentage: s.total > 0 ? Number(((s.present / s.total) * 100).toFixed(1)) : 0,
  }));

  const minPct = Number(threshold) || 75;
  const studentSummary = byStudent.map((st) => {
    const percentage = st.total > 0 ? Number(((st.present / st.total) * 100).toFixed(1)) : 0;
    return {
      studentId: st._id,
      studentName: st.student?.name || 'Unknown',
      admissionNumber: st.student?.admissionNumber || '',
      total: st.total,
      present: st.present,
      percentage,
      isShortage: percentage < minPct,
    };
  });

  const shortageAlerts = studentSummary.filter((s) => s.isShortage);

  sendResponse(res, {
    message: 'Attendance summary generated',
    data: {
      subjectWise,
      studentSummary,
      shortageAlerts,
      threshold: minPct,
    },
  });
});
