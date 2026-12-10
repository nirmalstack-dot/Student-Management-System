import mongoose from 'mongoose';
import { ATTENDANCE_STATUS, MARKS_WORKFLOW_STATUS, ROLES } from '@edunexus/constants';
import { College } from '../models/College.model.js';
import { User } from '../models/User.model.js';
import { Role } from '../models/Role.model.js';
import { Department } from '../models/Department.model.js';
import { Course } from '../models/Course.model.js';
import { Subject } from '../models/Subject.model.js';
import { Student } from '../models/Student.model.js';
import { Staff } from '../models/Staff.model.js';
import { Attendance } from '../models/Attendance.model.js';
import { Mark } from '../models/Mark.model.js';
import { Result } from '../models/Result.model.js';
import { FeeStructure } from '../models/FeeStructure.model.js';
import { Payment } from '../models/Payment.model.js';
import { Assignment } from '../models/Assignment.model.js';
import { Submission } from '../models/Submission.model.js';
import { Timetable } from '../models/Timetable.model.js';
import { Announcement } from '../models/Communication.model.js';
import { Leave } from '../models/LeaveAndComplaint.model.js';
import { AuditLog } from '../models/AuditLog.model.js';
import { CampusEvent } from '../models/CampusService.model.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function getAttendanceSummary(matchFilter) {
  const breakdown = await Attendance.aggregate([
    { $match: matchFilter },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const counts = {
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
    on_duty: 0,
  };
  let total = 0;
  for (const row of breakdown) {
    counts[row._id] = row.count;
    total += row.count;
  }

  const effectivePresent = counts.present + counts.on_duty;
  const pct = (n) => (total > 0 ? Number(((n / total) * 100).toFixed(1)) : 0);

  return {
    totalRecords: total,
    presentPercentage: total > 0 ? Number(((effectivePresent / total) * 100).toFixed(1)) : 0,
    distribution: [
      { name: 'Present', value: pct(effectivePresent), count: effectivePresent, color: '#38BDF8' },
      { name: 'Absent', value: pct(counts.absent), count: counts.absent, color: '#635BFF' },
      { name: 'Late', value: pct(counts.late), count: counts.late, color: '#F59E0B' },
      { name: 'Leave', value: pct(counts.leave), count: counts.leave, color: '#22C55E' },
    ],
  };
}

async function getEnrollmentTrend(collegeFilter) {
  const now = new Date();
  const thisYear = now.getFullYear();
  const lastYear = thisYear - 1;

  const agg = await Student.aggregate([
    { $match: collegeFilter },
    {
      $group: {
        _id: {
          year: { $year: '$admissionDate' },
          month: { $month: '$admissionDate' },
        },
        count: { $sum: 1 },
      },
    },
  ]);

  const map = new Map();
  for (const r of agg) {
    map.set(`${r._id.year}-${r._id.month}`, r.count);
  }

  let runningThisYear = 0;
  let runningLastYear = 0;
  return MONTHS.map((label, idx) => {
    const m = idx + 1;
    runningThisYear += map.get(`${thisYear}-${m}`) || 0;
    runningLastYear += map.get(`${lastYear}-${m}`) || 0;
    return {
      month: label,
      thisYear: runningThisYear,
      lastYear: runningLastYear,
    };
  });
}

export const getDashboardStatsController = asyncHandler(async (req, res) => {
  const user = req.user;
  const roleKey = user.roleKey;
  const collegeFilter =
    roleKey !== ROLES.SUPER_ADMIN && user.collegeId
      ? { collegeId: new mongoose.Types.ObjectId(user.collegeId) }
      : {};

  const upcomingEvents = await CampusEvent.find({
    ...collegeFilter,
    eventDate: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  })
    .sort({ eventDate: 1 })
    .limit(5)
    .lean();

  if (roleKey === ROLES.SUPER_ADMIN) {
    const [totalColleges, totalUsers, totalStudents, totalStaff, activeRoles, recentAuditLogs, colleges] =
      await Promise.all([
        College.countDocuments({}),
        User.countDocuments({}),
        Student.countDocuments({}),
        Staff.countDocuments({}),
        Role.countDocuments({ isActive: true }),
        AuditLog.find({}).sort({ createdAt: -1 }).limit(6).lean(),
        College.find({}).sort({ createdAt: -1 }).limit(5).lean(),
      ]);

    const [attendanceSummary, enrollmentTrend] = await Promise.all([
      getAttendanceSummary({}),
      getEnrollmentTrend({}),
    ]);

    return sendResponse(res, {
      message: 'Super Admin dashboard fetched',
      data: {
        roleKey,
        kpis: {
          totalColleges,
          totalUsers,
          totalStudents,
          totalStaff,
          activeRoles,
          attendancePercentage: attendanceSummary.presentPercentage,
        },
        enrollmentTrend,
        attendanceDistribution: attendanceSummary.distribution,
        recentColleges: colleges,
        recentAuditLogs,
        upcomingEvents,
      },
    });
  }

  if (roleKey === ROLES.SUB_ADMIN) {
    const [
      totalStudents,
      totalStaff,
      totalDepartments,
      attendanceSummary,
      enrollmentTrend,
      recentAdmissions,
      recentActivities,
      feeAgg,
    ] = await Promise.all([
      Student.countDocuments({ ...collegeFilter, status: 'active' }),
      Staff.countDocuments({ ...collegeFilter, status: 'active' }),
      Department.countDocuments({ ...collegeFilter, status: 'active' }),
      getAttendanceSummary(collegeFilter),
      getEnrollmentTrend(collegeFilter),
      Student.find(collegeFilter)
        .populate('departmentId', 'name code')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      AuditLog.find(collegeFilter).sort({ createdAt: -1 }).limit(6).lean(),
      Payment.aggregate([
        { $match: collegeFilter },
        { $group: { _id: null, totalCollected: { $sum: '$amountPaid' } } },
      ]),
    ]);

    return sendResponse(res, {
      message: 'Sub Admin dashboard fetched',
      data: {
        roleKey,
        kpis: {
          totalStudents,
          totalStaff,
          totalDepartments,
          assignedModulesCount: new Set((user.permissions || []).map((p) => p.module)).size,
          attendancePercentage: attendanceSummary.presentPercentage,
          totalFeeCollected: feeAgg[0]?.totalCollected || 0,
        },
        enrollmentTrend,
        attendanceDistribution: attendanceSummary.distribution,
        recentAdmissions,
        recentActivities,
        upcomingEvents,
      },
    });
  }

  if (roleKey === ROLES.ADMIN) {
    const [
      totalStudents,
      totalStaff,
      totalDepartments,
      totalCourses,
      recentAdmissions,
      attendanceSummary,
      enrollmentTrend,
      feeAgg,
      pendingLeavesCount,
    ] = await Promise.all([
      Student.countDocuments({ ...collegeFilter, status: 'active' }),
      Staff.countDocuments({ ...collegeFilter, status: 'active' }),
      Department.countDocuments({ ...collegeFilter, status: 'active' }),
      Course.countDocuments({ ...collegeFilter, status: 'active' }),
      Student.find(collegeFilter)
        .populate('departmentId', 'name code')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      getAttendanceSummary(collegeFilter),
      getEnrollmentTrend(collegeFilter),
      Payment.aggregate([
        { $match: collegeFilter },
        { $group: { _id: null, totalCollected: { $sum: '$amountPaid' }, count: { $sum: 1 } } },
      ]),
      Leave.countDocuments({ ...collegeFilter, status: 'pending' }),
    ]);

    return sendResponse(res, {
      message: 'Admin dashboard fetched',
      data: {
        roleKey,
        kpis: {
          totalStudents,
          totalStaff,
          totalDepartments,
          totalCourses,
          attendancePercentage: attendanceSummary.presentPercentage,
          totalFeeCollected: feeAgg[0]?.totalCollected || 0,
          pendingLeavesCount,
        },
        enrollmentTrend,
        attendanceDistribution: attendanceSummary.distribution,
        recentAdmissions,
        upcomingEvents,
      },
    });
  }

  if (roleKey === ROLES.HOD) {
    const deptFilter = {
      ...collegeFilter,
      ...(user.departmentId ? { departmentId: new mongoose.Types.ObjectId(user.departmentId) } : {}),
    };

    const [
      departmentStudents,
      departmentStaff,
      departmentSubjects,
      pendingMarksCount,
      pendingLeavesCount,
      recentStudents,
      attendanceSummary,
      enrollmentTrend,
    ] = await Promise.all([
      Student.countDocuments({ ...deptFilter, status: 'active' }),
      Staff.countDocuments({ ...deptFilter, status: 'active' }),
      Subject.countDocuments(deptFilter),
      Mark.countDocuments({ ...deptFilter, workflowStatus: MARKS_WORKFLOW_STATUS.SUBMITTED }),
      Leave.countDocuments({ ...deptFilter, status: 'pending' }),
      Student.find(deptFilter).populate('courseId', 'name code').sort({ createdAt: -1 }).limit(5).lean(),
      getAttendanceSummary(deptFilter),
      getEnrollmentTrend(deptFilter),
    ]);

    return sendResponse(res, {
      message: 'HOD dashboard fetched',
      data: {
        roleKey,
        kpis: {
          departmentStudents,
          departmentStaff,
          departmentSubjects,
          pendingMarksCount,
          pendingLeavesCount,
          attendancePercentage: attendanceSummary.presentPercentage,
        },
        enrollmentTrend,
        attendanceDistribution: attendanceSummary.distribution,
        recentAdmissions: recentStudents,
        upcomingEvents,
      },
    });
  }

  if (roleKey === ROLES.STAFF) {
    const staffId = user.staffProfile?._id;
    const assignedSubjects = staffId
      ? await Subject.find({ assignedStaffId: staffId })
          .populate('courseId', 'name code')
          .populate('departmentId', 'name code')
          .lean()
      : [];

    const subjectIds = assignedSubjects.map((s) => s._id);
    const [attendanceSummary, assignmentsCount, pendingEvaluations, timetableSlots] =
      await Promise.all([
        getAttendanceSummary(staffId ? { staffId: new mongoose.Types.ObjectId(staffId) } : collegeFilter),
        Assignment.countDocuments(staffId ? { staffId } : collegeFilter),
        Submission.countDocuments({
          ...collegeFilter,
          status: { $in: ['submitted', 'late'] },
        }),
        staffId
          ? Timetable.find({ staffId })
              .populate('subjectId', 'name code')
              .populate('sectionId', 'name')
              .sort({ dayOfWeek: 1, periodNumber: 1 })
              .limit(6)
              .lean()
          : [],
      ]);

    return sendResponse(res, {
      message: 'Staff dashboard fetched',
      data: {
        roleKey,
        kpis: {
          assignedSubjectsCount: assignedSubjects.length,
          attendancePercentage: attendanceSummary.presentPercentage,
          assignmentsCount,
          pendingEvaluations,
        },
        assignedSubjects,
        timetableSlots,
        attendanceDistribution: attendanceSummary.distribution,
        upcomingEvents,
      },
    });
  }

  // PARENT DASHBOARD
  if (roleKey === ROLES.PARENT) {
    const verifiedIds = user.parentProfile?.verifiedStudentIds || [];
    const primaryChildId = verifiedIds[0];
    if (!primaryChildId) {
      return sendResponse(res, {
        message: 'Parent dashboard fetched',
        data: {
          roleKey,
          kpis: { attendancePercentage: 0, cgpa: 0, pendingFeeDue: 0, linkedChildren: 0 },
          attendanceDistribution: [],
          upcomingEvents,
        },
      });
    }
    const [childAtt, latestChildResult, childPayments, childStudent] = await Promise.all([
      getAttendanceSummary({ studentId: new mongoose.Types.ObjectId(primaryChildId) }),
      Result.findOne({ studentId: primaryChildId, isPublished: true }).sort({ createdAt: -1 }).lean(),
      Payment.find({ studentId: primaryChildId }).lean(),
      Student.findById(primaryChildId).lean(),
    ]);
    const childFeeStructures = childStudent
      ? await FeeStructure.find({
          courseId: childStudent.courseId,
          semesterNumber: childStudent.semesterNumber,
          status: 'active',
        }).lean()
      : [];
    const childTotalFees = childFeeStructures.reduce((s, f) => s + (f.totalAmount || 0), 0);
    const childTotalPaid = childPayments.reduce(
      (s, p) => s + (p.amountPaid || 0) + (p.concessionAmount || 0),
      0
    );
    return sendResponse(res, {
      message: 'Parent dashboard fetched',
      data: {
        roleKey,
        kpis: {
          attendancePercentage: childAtt.presentPercentage,
          cgpa: latestChildResult?.cgpa || 0,
          pendingFeeDue: Math.max(0, childTotalFees - childTotalPaid),
          linkedChildren: verifiedIds.length,
        },
        attendanceDistribution: childAtt.distribution,
        upcomingEvents,
      },
    });
  }

  // STUDENT DASHBOARD
  const studentId = user.studentProfile?._id;
  if (!studentId) {
    return sendResponse(res, {
      message: 'Student dashboard fetched',
      data: {
        roleKey,
        kpis: {
          attendancePercentage: 0,
          cgpa: 0,
          pendingFeeDue: 0,
          activeAssignments: 0,
        },
        attendanceDistribution: [],
        upcomingEvents,
      },
    });
  }

  const student = await Student.findById(studentId)
    .populate('departmentId', 'name code')
    .populate('courseId', 'name code')
    .populate('sectionId', 'name')
    .lean();

  const [attendanceSummary, latestResult, feeStructures, payments, assignments, notices] =
    await Promise.all([
      getAttendanceSummary({ studentId: new mongoose.Types.ObjectId(studentId) }),
      Result.findOne({ studentId, isPublished: true }).sort({ createdAt: -1 }).lean(),
      FeeStructure.find({
        courseId: student.courseId?._id,
        semesterNumber: student.semesterNumber,
        status: 'active',
      }).lean(),
      Payment.find({ studentId }).lean(),
      Assignment.find({
        sectionId: student.sectionId?._id,
        status: 'active',
      })
        .populate('subjectId', 'name code')
        .sort({ dueDate: 1 })
        .limit(5)
        .lean(),
      Announcement.find({
        ...collegeFilter,
        $or: [{ targetRoles: { $size: 0 } }, { targetRoles: ROLES.STUDENT }],
      })
        .sort({ isPinned: -1, createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

  const totalFees = feeStructures.reduce((sum, f) => sum + (f.totalAmount || 0), 0);
  const totalPaid = payments.reduce((sum, p) => sum + (p.amountPaid || 0) + (p.concessionAmount || 0), 0);
  const pendingFeeDue = Math.max(0, totalFees - totalPaid);

  return sendResponse(res, {
    message: 'Student dashboard fetched',
    data: {
      roleKey,
      student,
      kpis: {
        attendancePercentage: attendanceSummary.presentPercentage,
        cgpa: latestResult?.cgpa || 0,
        sgpa: latestResult?.sgpa || 0,
        pendingFeeDue,
        activeAssignments: assignments.length,
      },
      attendanceDistribution: attendanceSummary.distribution,
      assignments,
      notices,
      upcomingEvents,
    },
  });
});
