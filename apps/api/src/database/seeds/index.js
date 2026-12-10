import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../../config/db.js';
import { env } from '../../config/env.js';
import { College } from '../../models/College.model.js';
import { seedRolesAndPermissions } from './seedRoles.js';
import { getSharedPasswordHash, seedCollegeAdminAndSubAdmins, seedSuperAdmin } from './seedUsers.js';
import { seedCollege } from './seedCollege.js';
import { seedDepartments } from './seedDepartments.js';
import { seedCoursesAndSections } from './seedCourses.js';
import { seedHodsAndStaff } from './seedStaff.js';
import { seedSubjects } from './seedSubjects.js';
import { seedStudentsAndParents } from './seedStudents.js';
import { seedEnrollments } from './seedEnrollments.js';
import { seedTimetable } from './seedTimetable.js';
import { seedAssignments } from './seedAssignments.js';
import { seedAttendance } from './seedAttendance.js';
import { seedExaminations } from './seedExaminations.js';
import { seedMarksAndResults } from './seedMarksAndResults.js';
import { seedFeesAndPayments } from './seedFeesAndPayments.js';
import { seedEvents } from './seedEvents.js';
import { seedLibrary } from './seedLibrary.js';
import { seedHostelAndTransport } from './seedHostelAndTransport.js';
import { seedPlacement } from './seedPlacement.js';
import { seedNotificationsAndAnnouncements } from './seedNotifications.js';
import { seedOtherModules } from './seedOtherModules.js';
import { verifyDatabaseIntegrity } from './verifySeed.js';

export async function runEnterpriseSeed({ skipConnect = false, reset = false, confirmReset = false } = {}) {
  if (env.nodeEnv === 'production' && reset) {
    throw new Error('SAFETY BLOCK: Destructive seed reset is strictly forbidden in production!');
  }

  if (!skipConnect) {
    await connectDB();
  }

  if (reset) {
    if (!confirmReset) {
      throw new Error('SAFETY BLOCK: Pass --confirm-reset explicitly to wipe development seed data.');
    }
    if (mongoose.connection.db) {
      await mongoose.connection.db.dropDatabase();
      console.log('[Seed] Development database dropped after explicit confirmation.');
    }
  }

  const existingCollege = await College.findOne({ code: 'ENIT' }).lean();
  if (existingCollege && !reset) {
    console.log('[Seed] EduNexus enterprise data already present (idempotent skip).');
    const report = await verifyDatabaseIntegrity({ skipConnect: true });
    if (!skipConnect) await disconnectDB();
    return report;
  }

  const startedAt = Date.now();
  const { roleMap, permByCode } = await seedRolesAndPermissions();
  const passwordHash = await getSharedPasswordHash();

  // Phase 1 & 3: Super Admin -> College & Academic Years
  const superAdmin = await seedSuperAdmin(roleMap, passwordHash);
  const { college, academicYears } = await seedCollege(superAdmin._id);

  // Phase 3: College Admin & 2 Sub Admins
  const { admin } = await seedCollegeAdminAndSubAdmins(college._id, roleMap, permByCode, passwordHash);

  // Phase 2 & 6: 8 Departments -> Courses, Semesters, Sections
  const { deptByCode } = await seedDepartments(college._id);
  const { courseByDeptCode, semesterByDeptCode, sectionsByDeptCode } = await seedCoursesAndSections(
    college._id,
    deptByCode,
    academicYears
  );

  // Phase 3 & 5: 8 HODs + 40 Staff
  const { hodUserByDeptCode, hodStaffByDeptCode, staffByDeptCode } = await seedHodsAndStaff(
    college._id,
    deptByCode,
    sectionsByDeptCode,
    roleMap,
    passwordHash
  );

  // Phase 6: Subjects
  const { subjectsByDeptCode } = await seedSubjects(
    college._id,
    deptByCode,
    courseByDeptCode,
    staffByDeptCode,
    hodStaffByDeptCode
  );

  // Phase 4 & 6: 120 Students + Enrollments + Parents
  const { studentsByDeptCode, allStudents, parents } = await seedStudentsAndParents(
    college._id,
    deptByCode,
    courseByDeptCode,
    semesterByDeptCode,
    sectionsByDeptCode,
    academicYears,
    roleMap,
    passwordHash
  );
  await seedEnrollments(college._id, allStudents, academicYears);

  // Phase 10: Timetable & Assignments
  await seedTimetable(
    college._id,
    academicYears,
    deptByCode,
    courseByDeptCode,
    sectionsByDeptCode,
    subjectsByDeptCode,
    staffByDeptCode
  );
  await seedAssignments(
    college._id,
    deptByCode,
    courseByDeptCode,
    sectionsByDeptCode,
    subjectsByDeptCode,
    staffByDeptCode,
    studentsByDeptCode
  );

  // Phase 7: Attendance + Smart Attendance
  await seedAttendance(
    college._id,
    academicYears,
    subjectsByDeptCode,
    studentsByDeptCode,
    staffByDeptCode,
    hodUserByDeptCode,
    sectionsByDeptCode
  );

  // Phase 8: Examinations, Marks & Results
  const { examsByDeptCode } = await seedExaminations(
    college._id,
    academicYears,
    deptByCode,
    courseByDeptCode,
    semesterByDeptCode,
    subjectsByDeptCode,
    admin._id
  );
  await seedMarksAndResults(
    college._id,
    academicYears,
    examsByDeptCode,
    subjectsByDeptCode,
    studentsByDeptCode,
    staffByDeptCode,
    hodUserByDeptCode,
    admin._id
  );

  // Phase 9: Fees & Payments
  await seedFeesAndPayments(
    college._id,
    academicYears,
    courseByDeptCode,
    semesterByDeptCode,
    studentsByDeptCode,
    admin._id
  );

  // Phase 11-16: Events, Library, Hostel, Transport, Placement, Notifications, Other Modules
  await seedEvents(college._id, deptByCode, admin._id);
  await seedLibrary(college._id, allStudents, hodUserByDeptCode);
  await seedHostelAndTransport(college._id, allStudents, admin._id);
  await seedPlacement(college._id, allStudents);
  await seedNotificationsAndAnnouncements(
    college._id,
    admin,
    deptByCode,
    hodUserByDeptCode,
    staffByDeptCode,
    allStudents,
    parents
  );
  await seedOtherModules(
    college._id,
    academicYears,
    admin,
    deptByCode,
    courseByDeptCode,
    subjectsByDeptCode,
    hodUserByDeptCode,
    staffByDeptCode,
    studentsByDeptCode,
    allStudents,
    parents
  );

  const report = await verifyDatabaseIntegrity({ skipConnect: true });
  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(`[Seed] EduNexus ERP enterprise database seeded & verified in ${elapsedSec}s.`);

  if (!skipConnect) {
    console.table(report.counts);
    await disconnectDB();
  }

  return report;
}

if (process.argv[1]?.endsWith('index.js')) {
  const args = process.argv.slice(2);
  const reset = args.includes('--reset');
  const confirmReset = args.includes('--confirm-reset');
  runEnterpriseSeed({ reset, confirmReset }).catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}
