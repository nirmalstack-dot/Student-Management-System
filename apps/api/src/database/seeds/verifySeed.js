import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../../config/db.js';
import { College } from '../../models/College.model.js';
import { AcademicYear } from '../../models/AcademicYear.model.js';
import { Department } from '../../models/Department.model.js';
import { Course } from '../../models/Course.model.js';
import { Semester } from '../../models/Semester.model.js';
import { Section } from '../../models/Section.model.js';
import { Subject } from '../../models/Subject.model.js';
import { Role } from '../../models/Role.model.js';
import { Permission } from '../../models/Permission.model.js';
import { User } from '../../models/User.model.js';
import { Staff } from '../../models/Staff.model.js';
import { Student } from '../../models/Student.model.js';
import { Enrollment } from '../../models/Enrollment.model.js';
import { Attendance } from '../../models/Attendance.model.js';
import { Examination } from '../../models/Examination.model.js';
import { Mark } from '../../models/Mark.model.js';
import { Result } from '../../models/Result.model.js';
import { FeeStructure } from '../../models/FeeStructure.model.js';
import { Payment } from '../../models/Payment.model.js';
import { Timetable } from '../../models/Timetable.model.js';
import { Assignment } from '../../models/Assignment.model.js';
import { Submission } from '../../models/Submission.model.js';
import {
  CampusEvent,
  HostelOutpass,
  HostelRoom,
  HostelVisitor,
  LibraryBook,
  LibraryIssue,
  LibraryReservation,
  MessMenu,
  TransportRoute,
  CertificateRequest,
} from '../../models/CampusService.model.js';
import { JobPosting, PlacementApplication, PlacementCompany } from '../../models/Placement.model.js';
import { Announcement, Notification } from '../../models/Communication.model.js';
import { AdmissionApplication } from '../../models/AdmissionApplication.model.js';
import { ParentProfile } from '../../models/ParentPortal.model.js';
import { Grievance } from '../../models/Grievance.model.js';
import { StudentPortfolio } from '../../models/StudentPortfolio.model.js';
import { OnlineExam, QuestionBank } from '../../models/OnlineExam.model.js';
import {
  CampusFeedback,
  CampusVisitor,
  CollegeExpense,
  InventoryItem,
  LabFacility,
  LostFoundItem,
  ResearchProject,
  ScholarshipProgram,
  StudentClub,
} from '../../models/CampusOperations.model.js';
import { Leave } from '../../models/LeaveAndComplaint.model.js';
import { AuditLog } from '../../models/AuditLog.model.js';

export async function verifyDatabaseIntegrity({ skipConnect = false } = {}) {
  if (!skipConnect) {
    await connectDB();
  }

  const counts = {
    colleges: await College.countDocuments(),
    academicYears: await AcademicYear.countDocuments(),
    departments: await Department.countDocuments(),
    courses: await Course.countDocuments(),
    semesters: await Semester.countDocuments(),
    sections: await Section.countDocuments(),
    subjects: await Subject.countDocuments(),
    roles: await Role.countDocuments(),
    permissions: await Permission.countDocuments(),
    users: await User.countDocuments(),
    staff: await Staff.countDocuments(),
    students: await Student.countDocuments(),
    enrollments: await Enrollment.countDocuments(),
    attendance: await Attendance.countDocuments(),
    examinations: await Examination.countDocuments(),
    marks: await Mark.countDocuments(),
    results: await Result.countDocuments(),
    feeStructures: await FeeStructure.countDocuments(),
    payments: await Payment.countDocuments(),
    timetables: await Timetable.countDocuments(),
    assignments: await Assignment.countDocuments(),
    submissions: await Submission.countDocuments(),
    events: await CampusEvent.countDocuments(),
    libraryBooks: await LibraryBook.countDocuments(),
    libraryIssues: await LibraryIssue.countDocuments(),
    libraryReservations: await LibraryReservation.countDocuments(),
    hostelRooms: await HostelRoom.countDocuments(),
    hostelOutpasses: await HostelOutpass.countDocuments(),
    hostelVisitors: await HostelVisitor.countDocuments(),
    messMenus: await MessMenu.countDocuments(),
    transportRoutes: await TransportRoute.countDocuments(),
    placementCompanies: await PlacementCompany.countDocuments(),
    jobPostings: await JobPosting.countDocuments(),
    placementApplications: await PlacementApplication.countDocuments(),
    notifications: await Notification.countDocuments(),
    announcements: await Announcement.countDocuments(),
    admissions: await AdmissionApplication.countDocuments(),
    parents: await ParentProfile.countDocuments(),
    leaves: await Leave.countDocuments(),
    grievances: await Grievance.countDocuments(),
    certificates: await CertificateRequest.countDocuments(),
    portfolios: await StudentPortfolio.countDocuments(),
    onlineExams: await OnlineExam.countDocuments(),
    questionBank: await QuestionBank.countDocuments(),
    labs: await LabFacility.countDocuments(),
    inventory: await InventoryItem.countDocuments(),
    campusVisitors: await CampusVisitor.countDocuments(),
    clubs: await StudentClub.countDocuments(),
    feedback: await CampusFeedback.countDocuments(),
    research: await ResearchProject.countDocuments(),
    scholarships: await ScholarshipProgram.countDocuments(),
    expenses: await CollegeExpense.countDocuments(),
    lostFound: await LostFoundItem.countDocuments(),
    auditLogs: await AuditLog.countDocuments(),
  };

  // Integrity checks
  const issues = [];

  // 1. Check duplicates
  const dupEmails = await User.aggregate([
    { $group: { _id: '$email', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  if (dupEmails.length) issues.push(`Duplicate user emails found: ${dupEmails.length}`);

  const dupAdm = await Student.aggregate([
    { $group: { _id: '$admissionNumber', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  if (dupAdm.length) issues.push(`Duplicate admission numbers found: ${dupAdm.length}`);

  const dupEmp = await Staff.aggregate([
    { $group: { _id: '$employeeCode', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  if (dupEmp.length) issues.push(`Duplicate employee codes found: ${dupEmp.length}`);

  // 2. Check orphaned students / attendance / marks
  const [deptIds, studentIds, subjectIds, examIds] = await Promise.all([
    Department.distinct('_id'),
    Student.distinct('_id'),
    Subject.distinct('_id'),
    Examination.distinct('_id'),
  ]);

  const orphanStudents = await Student.countDocuments({ departmentId: { $nin: deptIds } });
  if (orphanStudents > 0) issues.push(`Orphaned students without valid department: ${orphanStudents}`);

  const orphanAtt = await Attendance.countDocuments({
    $or: [{ studentId: { $nin: studentIds } }, { subjectId: { $nin: subjectIds } }],
  });
  if (orphanAtt > 0) issues.push(`Orphaned attendance records: ${orphanAtt}`);

  const orphanMarks = await Mark.countDocuments({
    $or: [
      { studentId: { $nin: studentIds } },
      { subjectId: { $nin: subjectIds } },
      { examinationId: { $nin: examIds } },
    ],
  });
  if (orphanMarks > 0) issues.push(`Orphaned mark records: ${orphanMarks}`);

  // 3. Check negative payment amounts or invalid marks
  const badPayments = await Payment.countDocuments({ amountPaid: { $lt: 0 } });
  if (badPayments > 0) issues.push(`Negative payments detected: ${badPayments}`);

  const badMarks = await Mark.countDocuments({
    $expr: { $gt: ['$totalMarks', '$maxMarks'] },
  });
  if (badMarks > 0) issues.push(`Marks exceeding maxMarks detected: ${badMarks}`);

  // 4. Check timetable staff/room conflicts
  const staffConflicts = await Timetable.aggregate([
    { $group: { _id: { staffId: '$staffId', dayOfWeek: '$dayOfWeek', periodNumber: '$periodNumber' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  if (staffConflicts.length) issues.push(`Staff timetable conflicts detected: ${staffConflicts.length}`);

  if (issues.length > 0) {
    throw new Error(`Seed verification failed:\n- ${issues.join('\n- ')}`);
  }

  if (!skipConnect) {
    console.log('\n=== EDUNEXUS DATABASE VERIFICATION REPORT ===');
    console.table(counts);
    console.log('Integrity Checks: ALL PASSED (0 duplicates, 0 orphans, 0 conflicts, 0 negative balances)');
    await disconnectDB();
  }

  return { counts, issues };
}

if (process.argv[1]?.endsWith('verifySeed.js')) {
  verifyDatabaseIntegrity().catch((err) => {
    console.error('[Verify] Failed:', err.message);
    process.exit(1);
  });
}
