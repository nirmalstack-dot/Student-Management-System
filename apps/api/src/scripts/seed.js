import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { ensureDefaultRbacSeed } from '../services/rbac.service.js';
import { College } from '../models/College.model.js';
import { Role } from '../models/Role.model.js';
import { User } from '../models/User.model.js';
import { Department } from '../models/Department.model.js';
import { AcademicYear } from '../models/AcademicYear.model.js';
import { Course } from '../models/Course.model.js';
import { Semester } from '../models/Semester.model.js';
import { Section } from '../models/Section.model.js';
import { Subject } from '../models/Subject.model.js';
import { Staff } from '../models/Staff.model.js';
import { Student } from '../models/Student.model.js';
import { Enrollment } from '../models/Enrollment.model.js';
import { Attendance } from '../models/Attendance.model.js';
import { Examination } from '../models/Examination.model.js';
import { Mark } from '../models/Mark.model.js';
import { Result } from '../models/Result.model.js';
import { FeeStructure } from '../models/FeeStructure.model.js';
import { Payment } from '../models/Payment.model.js';
import { Timetable } from '../models/Timetable.model.js';
import { Assignment } from '../models/Assignment.model.js';
import { Announcement, Notification } from '../models/Communication.model.js';
import { Complaint, Leave } from '../models/LeaveAndComplaint.model.js';
import {
  CampusEvent,
  CertificateRequest,
  DigitalResource,
  HostelRoom,
  LibraryBook,
  MessMenu,
  PlacementDrive,
  TransportRoute,
} from '../models/CampusService.model.js';
import { AdmissionApplication } from '../models/AdmissionApplication.model.js';
import { ParentProfile } from '../models/ParentPortal.model.js';
import { JobPosting } from '../models/Placement.model.js';
import { OnlineExam, QuestionBank } from '../models/OnlineExam.model.js';
import { Grievance } from '../models/Grievance.model.js';
import { StudentPortfolio } from '../models/StudentPortfolio.model.js';
import { LabFacility, ScholarshipProgram, StudentClub } from '../models/CampusOperations.model.js';
import { CampusBranch } from '../models/Saas.model.js';
import { ROLES } from '@edunexus/constants';
import { calculateSGPA } from '@edunexus/shared';

export async function seedDatabase({ skipConnect = false } = {}) {
  if (!skipConnect) {
    await connectDB();
  }
  await ensureDefaultRbacSeed();

  const existingCollege = await College.findOne({ code: 'ENIT' });
  if (existingCollege) {
    console.log('[Seed] Database already seeded. Skipping duplicate seed.');
    if (!skipConnect) await disconnectDB();
    return;
  }

  const passwordHash = await bcrypt.hash('Password@123', 10);
  const roles = await Role.find({}).lean();
  const roleMap = new Map(roles.map((r) => [r.key, r._id]));

  // 1. Super Admin & College
  const superAdmin = await User.create({
    name: 'Dr. Vikram Sethi',
    email: 'superadmin@edunexus.edu',
    passwordHash,
    phone: '+91 9800000001',
    roleId: roleMap.get(ROLES.SUPER_ADMIN),
    roleKey: ROLES.SUPER_ADMIN,
  });

  const college = await College.create({
    name: 'EduNexus Institute of Technology',
    code: 'ENIT',
    email: 'registrar@edunexus.edu',
    phone: '+91 80 4123 9000',
    address: '12 Knowledge Corridor, Electronic City',
    city: 'Bengaluru',
    state: 'Karnataka',
    website: 'https://edunexus.edu',
    establishedYear: 2008,
    createdBy: superAdmin._id,
  });

  // 2. Admin & Sub Admin
  const adminUser = await User.create({
    name: 'Admin',
    email: 'admin@edunexus.edu',
    passwordHash,
    phone: '+91 9800000002',
    roleId: roleMap.get(ROLES.ADMIN),
    roleKey: ROLES.ADMIN,
    collegeId: college._id,
  });

  await User.create({
    name: 'Meera Subramanian',
    email: 'subadmin@edunexus.edu',
    passwordHash,
    phone: '+91 9800000003',
    roleId: roleMap.get(ROLES.SUB_ADMIN),
    roleKey: ROLES.SUB_ADMIN,
    collegeId: college._id,
  });

  // 3. Academic Year
  const ayCurrent = await AcademicYear.create({
    collegeId: college._id,
    name: '2026-2027',
    startDate: new Date('2026-06-01'),
    endDate: new Date('2027-05-31'),
    isCurrent: true,
    status: 'active',
  });

  // 4. Departments
  const [cseDept, eceDept, mechDept, bioDept] = await Department.create([
    {
      collegeId: college._id,
      name: 'Computer Science',
      code: 'CSE',
      description: 'Department of Computer Science and Engineering',
      establishedYear: 2008,
    },
    {
      collegeId: college._id,
      name: 'Electronics',
      code: 'ECE',
      description: 'Department of Electronics and Communication Engineering',
      establishedYear: 2009,
    },
    {
      collegeId: college._id,
      name: 'Mechanical Engg.',
      code: 'MECH',
      description: 'Department of Mechanical Engineering',
      establishedYear: 2010,
    },
    {
      collegeId: college._id,
      name: 'Biotechnology',
      code: 'BIO',
      description: 'Department of Biotechnology & Life Sciences',
      establishedYear: 2012,
    },
  ]);

  // 5. Courses
  const [btechCse, btechEce, btechMech, btechBio] = await Course.create([
    {
      collegeId: college._id,
      departmentId: cseDept._id,
      name: 'B.Tech Computer Science & Engineering',
      code: 'BTCSE',
      programType: 'UG',
      durationYears: 4,
      totalSemesters: 8,
      totalCredits: 160,
    },
    {
      collegeId: college._id,
      departmentId: eceDept._id,
      name: 'B.Tech Electronics & Communication',
      code: 'BTECE',
      programType: 'UG',
      durationYears: 4,
      totalSemesters: 8,
      totalCredits: 160,
    },
    {
      collegeId: college._id,
      departmentId: mechDept._id,
      name: 'B.Tech Mechanical Engineering',
      code: 'BTMECH',
      programType: 'UG',
      durationYears: 4,
      totalSemesters: 8,
      totalCredits: 160,
    },
    {
      collegeId: college._id,
      departmentId: bioDept._id,
      name: 'B.Tech Biotechnology',
      code: 'BTBIO',
      programType: 'UG',
      durationYears: 4,
      totalSemesters: 8,
      totalCredits: 160,
    },
  ]);

  // 6. Semesters & Sections
  const sem3Cse = await Semester.create({
    collegeId: college._id,
    academicYearId: ayCurrent._id,
    courseId: btechCse._id,
    name: 'Semester 3',
    number: 3,
    status: 'active',
  });

  const sem3Ece = await Semester.create({
    collegeId: college._id,
    academicYearId: ayCurrent._id,
    courseId: btechEce._id,
    name: 'Semester 3',
    number: 3,
    status: 'active',
  });

  const [secCseA, secEceA] = await Section.create([
    {
      collegeId: college._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      semesterId: sem3Cse._id,
      academicYearId: ayCurrent._id,
      name: 'CSE-A',
      capacity: 60,
    },
    {
      collegeId: college._id,
      departmentId: eceDept._id,
      courseId: btechEce._id,
      semesterId: sem3Ece._id,
      academicYearId: ayCurrent._id,
      name: 'ECE-A',
      capacity: 60,
    },
  ]);

  // 7. HOD & Staff Accounts
  const hodUser = await User.create({
    name: 'Dr. Kavita Rao',
    email: 'hod.cse@edunexus.edu',
    passwordHash,
    phone: '+91 9800000010',
    roleId: roleMap.get(ROLES.HOD),
    roleKey: ROLES.HOD,
    collegeId: college._id,
    departmentId: cseDept._id,
  });

  cseDept.hodId = hodUser._id;
  await cseDept.save();

  const staffUser = await User.create({
    name: 'Prof. Arjun Deshmukh',
    email: 'staff.cse@edunexus.edu',
    passwordHash,
    phone: '+91 9800000011',
    roleId: roleMap.get(ROLES.STAFF),
    roleKey: ROLES.STAFF,
    collegeId: college._id,
    departmentId: cseDept._id,
  });

  const [hodStaff, facultyCse] = await Staff.create([
    {
      collegeId: college._id,
      userId: hodUser._id,
      employeeCode: 'EMP20260001',
      name: hodUser.name,
      email: hodUser.email,
      phone: hodUser.phone,
      departmentId: cseDept._id,
      designation: 'Professor & HOD',
      qualification: 'Ph.D. Computer Science (IISc)',
      experienceYears: 15,
      specialization: 'Distributed Systems',
      joiningDate: new Date('2015-07-01'),
      salary: 145000,
    },
    {
      collegeId: college._id,
      userId: staffUser._id,
      employeeCode: 'EMP20260002',
      name: staffUser.name,
      email: staffUser.email,
      phone: staffUser.phone,
      departmentId: cseDept._id,
      designation: 'Assistant Professor',
      qualification: 'M.Tech AI & Data Science',
      experienceYears: 6,
      specialization: 'Algorithms & Databases',
      joiningDate: new Date('2021-08-01'),
      salary: 88000,
    },
  ]);

  // 8. Subjects
  const [subDsa, subDbms, subOs] = await Subject.create([
    {
      collegeId: college._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      name: 'Data Structures & Algorithms',
      code: 'CS301',
      semesterNumber: 3,
      credits: 4,
      type: 'theory',
      assignedStaffId: facultyCse._id,
    },
    {
      collegeId: college._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      name: 'Database Management Systems',
      code: 'CS302',
      semesterNumber: 3,
      credits: 4,
      type: 'theory',
      assignedStaffId: facultyCse._id,
    },
    {
      collegeId: college._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      name: 'Operating Systems',
      code: 'CS303',
      semesterNumber: 3,
      credits: 3,
      type: 'theory',
      assignedStaffId: hodStaff._id,
    },
  ]);

  facultyCse.assignedSubjectIds = [subDsa._id, subDbms._id];
  facultyCse.assignedSectionIds = [secCseA._id];
  await facultyCse.save();

  // 9. Students
  const seedStudents = [
    {
      name: 'Aarav Sharma',
      email: 'student1@edunexus.edu',
      adm: 'ADM20260001',
      dept: cseDept._id,
      course: btechCse._id,
      sem: sem3Cse._id,
      sec: secCseA._id,
      gender: 'male',
    },
    {
      name: 'Diya Krishnan',
      email: 'student2@edunexus.edu',
      adm: 'ADM20260002',
      dept: eceDept._id,
      course: btechEce._id,
      sem: sem3Ece._id,
      sec: secEceA._id,
      gender: 'female',
    },
    {
      name: 'Rohan Mehta',
      email: 'student3@edunexus.edu',
      adm: 'ADM20260003',
      dept: mechDept._id,
      course: btechMech._id,
      sem: null,
      sec: null,
      gender: 'male',
    },
    {
      name: 'Sneha Iyer',
      email: 'student4@edunexus.edu',
      adm: 'ADM20260004',
      dept: bioDept._id,
      course: btechBio._id,
      sem: null,
      sec: null,
      gender: 'female',
    },
  ];

  const createdStudents = [];
  for (let i = 0; i < seedStudents.length; i++) {
    const s = seedStudents[i];
    const u = await User.create({
      name: s.name,
      email: s.email,
      passwordHash,
      phone: `+91 981111000${i + 1}`,
      roleId: roleMap.get(ROLES.STUDENT),
      roleKey: ROLES.STUDENT,
      collegeId: college._id,
      departmentId: s.dept,
    });

    const st = await Student.create({
      collegeId: college._id,
      userId: u._id,
      admissionNumber: s.adm,
      rollNumber: s.adm,
      name: s.name,
      email: s.email,
      phone: `+91 981111000${i + 1}`,
      gender: s.gender,
      dateOfBirth: new Date('2005-05-14'),
      bloodGroup: 'O+',
      departmentId: s.dept,
      courseId: s.course,
      academicYearId: ayCurrent._id,
      semesterId: s.sem,
      sectionId: s.sec,
      semesterNumber: 3,
      admissionDate: new Date(2026, i * 2, 10),
      guardian: {
        name: `Parent of ${s.name}`,
        relation: 'Father',
        phone: `+91 982222000${i + 1}`,
        occupation: 'Engineer',
      },
      address: {
        street: `${10 + i} Indiranagar Main Rd`,
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
      },
    });
    await Enrollment.create({
      collegeId: college._id,
      studentId: st._id,
      academicYearId: ayCurrent._id,
      departmentId: s.dept,
      courseId: s.course,
      semesterId: s.sem,
      sectionId: s.sec,
      semesterNumber: 3,
    });
    createdStudents.push(st);
  }

  // 10. Attendance
  const aarav = createdStudents[0];
  const statuses = ['present', 'present', 'present', 'present', 'late', 'absent', 'present', 'leave'];
  for (let d = 0; d < statuses.length; d++) {
    const dt = new Date(Date.now() - d * 24 * 60 * 60 * 1000);
    await Attendance.create({
      collegeId: college._id,
      academicYearId: ayCurrent._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      semesterId: sem3Cse._id,
      sectionId: secCseA._id,
      subjectId: subDsa._id,
      studentId: aarav._id,
      staffId: facultyCse._id,
      date: dt,
      dateKey: dt.toISOString().slice(0, 10),
      periodNumber: 1,
      status: statuses[d],
      markedBy: staffUser._id,
    });
  }

  // 11. Examinations, Marks & Published Result
  const exam = await Examination.create({
    collegeId: college._id,
    academicYearId: ayCurrent._id,
    departmentId: cseDept._id,
    courseId: btechCse._id,
    semesterId: sem3Cse._id,
    semesterNumber: 3,
    name: 'Mid Semester Examination',
    code: 'MSE-2026-S3',
    type: 'mid_semester',
    startDate: new Date('2026-10-15'),
    endDate: new Date('2026-10-25'),
    status: 'published',
    schedules: [
      {
        subjectId: subDsa._id,
        examDate: new Date('2026-10-15'),
        startTime: '09:00 AM',
        endTime: '12:00 PM',
        room: 'LH-201',
        maxMarks: 100,
        passingMarks: 40,
      },
      {
        subjectId: subDbms._id,
        examDate: new Date('2026-10-18'),
        startTime: '09:00 AM',
        endTime: '12:00 PM',
        room: 'LH-201',
        maxMarks: 100,
        passingMarks: 40,
      },
    ],
    createdBy: adminUser._id,
  });

  await Mark.create([
    {
      collegeId: college._id,
      examinationId: exam._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      subjectId: subDsa._id,
      studentId: aarav._id,
      internalMarks: 27,
      externalMarks: 64,
      totalMarks: 91,
      maxMarks: 100,
      passingMarks: 40,
      grade: 'O',
      gradePoints: 10,
      passed: true,
      workflowStatus: 'published',
      enteredBy: staffUser._id,
      verifiedBy: hodUser._id,
      approvedBy: adminUser._id,
    },
    {
      collegeId: college._id,
      examinationId: exam._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      subjectId: subDbms._id,
      studentId: aarav._id,
      internalMarks: 25,
      externalMarks: 59,
      totalMarks: 84,
      maxMarks: 100,
      passingMarks: 40,
      grade: 'A+',
      gradePoints: 9,
      passed: true,
      workflowStatus: 'published',
      enteredBy: staffUser._id,
      verifiedBy: hodUser._id,
      approvedBy: adminUser._id,
    },
  ]);

  const sgpa = calculateSGPA([
    {
      subjectId: subDsa._id,
      subjectCode: subDsa.code,
      subjectName: subDsa.name,
      credits: subDsa.credits,
      internalMarks: 27,
      externalMarks: 64,
      totalMarks: 91,
      maxMarks: 100,
      passingMarks: 40,
    },
    {
      subjectId: subDbms._id,
      subjectCode: subDbms.code,
      subjectName: subDbms.name,
      credits: subDbms.credits,
      internalMarks: 25,
      externalMarks: 59,
      totalMarks: 84,
      maxMarks: 100,
      passingMarks: 40,
    },
  ]);

  await Result.create({
    collegeId: college._id,
    examinationId: exam._id,
    academicYearId: ayCurrent._id,
    departmentId: cseDept._id,
    courseId: btechCse._id,
    semesterNumber: 3,
    studentId: aarav._id,
    subjects: sgpa.subjects,
    totalCredits: sgpa.totalCredits,
    sgpa: sgpa.sgpa,
    cgpa: sgpa.sgpa,
    resultStatus: sgpa.resultStatus,
    isPublished: true,
    publishedBy: adminUser._id,
    publishedAt: new Date(),
  });

  // 12. Fee Structure & Payment
  const feeStructure = await FeeStructure.create({
    collegeId: college._id,
    academicYearId: ayCurrent._id,
    courseId: btechCse._id,
    semesterNumber: 3,
    name: 'B.Tech CSE Semester 3 Tuition & Lab Fees',
    components: [
      { title: 'Tuition Fee', amount: 65000 },
      { title: 'Laboratory & Compute Fee', amount: 12000 },
      { title: 'Library & Exam Fee', amount: 5000 },
    ],
    totalAmount: 82000,
    dueDate: new Date('2026-12-30'),
  });

  await Payment.create({
    collegeId: college._id,
    departmentId: cseDept._id,
    studentId: aarav._id,
    feeStructureId: feeStructure._id,
    academicYearId: ayCurrent._id,
    receiptNumber: 'RCP202600001',
    totalDue: 82000,
    concessionAmount: 10000,
    scholarshipName: 'Merit Excellence Grant',
    amountPaid: 42000,
    installmentNumber: 1,
    paymentMethod: 'upi',
    transactionRef: 'UPI-8492038491',
    status: 'partial',
    recordedBy: adminUser._id,
  });

  // 13. Timetable & Assignment
  await Timetable.create([
    {
      collegeId: college._id,
      academicYearId: ayCurrent._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      semesterNumber: 3,
      sectionId: secCseA._id,
      dayOfWeek: 'Monday',
      periodNumber: 1,
      startTime: '09:00',
      endTime: '10:00',
      subjectId: subDsa._id,
      staffId: facultyCse._id,
      room: 'CS-101',
    },
    {
      collegeId: college._id,
      academicYearId: ayCurrent._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      semesterNumber: 3,
      sectionId: secCseA._id,
      dayOfWeek: 'Tuesday',
      periodNumber: 2,
      startTime: '10:15',
      endTime: '11:15',
      subjectId: subDbms._id,
      staffId: facultyCse._id,
      room: 'CS-102',
    },
    {
      collegeId: college._id,
      academicYearId: ayCurrent._id,
      departmentId: cseDept._id,
      courseId: btechCse._id,
      semesterNumber: 3,
      sectionId: secCseA._id,
      dayOfWeek: 'Wednesday',
      periodNumber: 1,
      startTime: '09:00',
      endTime: '10:00',
      subjectId: subOs._id,
      staffId: hodStaff._id,
      room: 'CS-103',
    },
  ]);

  await Assignment.create({
    collegeId: college._id,
    departmentId: cseDept._id,
    courseId: btechCse._id,
    sectionId: secCseA._id,
    subjectId: subDsa._id,
    staffId: facultyCse._id,
    title: 'Red-Black Trees & Graph Traversal Implementation',
    description: 'Implement Red-Black Tree insertion and Dijkstra shortest path in C++ or Java with complexity analysis.',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    maxMarks: 20,
  });

  // 14. Announcements, Events, Leaves, Complaints & Campus Services
  await Announcement.create({
    collegeId: college._id,
    title: 'Odd Semester End-Term Exam Schedule Released',
    content: 'All UG and PG students are advised to check their examination timetable and clear pending fee dues.',
    category: 'examination',
    isPinned: true,
    publishedBy: adminUser._id,
  });

  await Notification.create({
    collegeId: college._id,
    userId: aarav.userId,
    title: 'Welcome to EduNexus Portal',
    message: 'Your semester 3 results and timetable are now available.',
    category: 'system',
    link: '/dashboard',
  });

  await CampusEvent.create([
    {
      collegeId: college._id,
      title: 'Mid Semester Examination',
      subtitle: 'UG Courses',
      category: 'exam',
      eventDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      startTime: '09:00 AM',
      endTime: '12:00 PM',
      venue: 'Examination Block A',
      createdBy: adminUser._id,
    },
    {
      collegeId: college._id,
      title: 'Academic Calendar Review',
      subtitle: 'Staff Meeting',
      category: 'meeting',
      eventDate: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000),
      startTime: '02:00 PM',
      endTime: '03:30 PM',
      venue: 'Senate Conference Hall',
      createdBy: adminUser._id,
    },
    {
      collegeId: college._id,
      title: 'Lab Viva Voce',
      subtitle: 'Science & Engineering Departments',
      category: 'academic',
      eventDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
      startTime: '09:00 AM',
      endTime: '01:00 PM',
      venue: 'Central Computing Lab',
      createdBy: adminUser._id,
    },
  ]);

  await Leave.create({
    collegeId: college._id,
    departmentId: cseDept._id,
    applicantId: staffUser._id,
    applicantRole: ROLES.STAFF,
    applicantName: staffUser.name,
    leaveType: 'academic',
    startDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
    endDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
    reason: 'Attending IEEE International Conference on Cloud Systems',
    status: 'pending',
  });

  await Complaint.create({
    collegeId: college._id,
    departmentId: cseDept._id,
    submittedBy: aarav.userId,
    submittedByName: aarav.name,
    title: 'Projector calibration needed in CS-102',
    description: 'The HDMI projector in classroom CS-102 flickers intermittently.',
    category: 'infrastructure',
    priority: 'medium',
  });

  await LibraryBook.create([
    {
      collegeId: college._id,
      isbn: '978-0262046305',
      title: 'Introduction to Algorithms (CLRS)',
      author: 'Thomas H. Cormen',
      category: 'Computer Science',
      totalCopies: 12,
      availableCopies: 10,
      shelfLocation: 'CS-A1',
    },
    {
      collegeId: college._id,
      isbn: '978-0078022159',
      title: 'Database System Concepts',
      author: 'Abraham Silberschatz',
      category: 'Databases',
      totalCopies: 8,
      availableCopies: 7,
      shelfLocation: 'CS-B4',
    },
  ]);

  await HostelRoom.create({
    collegeId: college._id,
    hostelName: 'Aryabhata Boys Hostel',
    roomNumber: 'B-204',
    roomType: 'double',
    capacity: 2,
    occupantIds: [aarav._id],
    monthlyFee: 6800,
    status: 'available',
  });

  await TransportRoute.create({
    collegeId: college._id,
    routeName: 'Indiranagar — Electronic City Express',
    routeCode: 'RT-01',
    vehicleNumber: 'KA-01-ED-4421',
    driverName: 'Ramesh Kumar',
    driverPhone: '+91 9844001122',
    stops: ['Indiranagar', 'Koramangala', 'Silk Board', 'EduNexus Campus'],
    capacity: 45,
    assignedStudentIds: [aarav._id],
    monthlyFee: 2500,
  });

  await PlacementDrive.create({
    collegeId: college._id,
    companyName: 'Google Cloud India',
    roleTitle: 'Software Engineer (University Grad)',
    packageLpa: 28.5,
    eligibilityCgpa: 7.5,
    driveDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
    location: 'EduNexus Placement Cell',
    status: 'upcoming',
  });

  await CertificateRequest.create({
    collegeId: college._id,
    studentId: aarav._id,
    certificateType: 'bonafide',
    purpose: 'Passport & Internship Verification',
    status: 'pending',
  });

  // 15. Expanded Enterprise ERP Seed Data (Parent, Admissions, Placement, Online Exam, Grievance, Portfolio, Ops, SaaS)
  const parentUser = await User.create({
    name: 'Rajesh Sharma',
    email: 'parent@edunexus.edu',
    passwordHash,
    phone: '+91 9822220001',
    roleId: roleMap.get(ROLES.PARENT),
    roleKey: ROLES.PARENT,
    collegeId: college._id,
  });

  await ParentProfile.create({
    collegeId: college._id,
    userId: parentUser._id,
    name: parentUser.name,
    email: parentUser.email,
    phone: parentUser.phone,
    linkedStudents: [
      {
        studentId: aarav._id,
        relationship: 'Father',
        verificationStatus: 'verified',
        verifiedBy: adminUser._id,
        verifiedAt: new Date(),
      },
    ],
  });

  await AdmissionApplication.create([
    {
      collegeId: college._id,
      applicationNumber: 'APP20260001',
      applicantName: 'Niharika Verma',
      email: 'niharika.v@example.edu',
      phone: '+91 9845011223',
      gender: 'female',
      dateOfBirth: new Date('2007-04-12'),
      departmentId: cseDept._id,
      courseId: btechCse._id,
      academicYearId: ayCurrent._id,
      leadSource: 'website',
      stage: 'merit_listed',
      qualifyingPercentage: 94.2,
      entranceScore: 91.5,
      meritScore: 93.12,
      documentVerified: true,
      guardianName: 'Suresh Verma',
      guardianPhone: '+91 9845011200',
    },
    {
      collegeId: college._id,
      applicationNumber: 'APP20260002',
      applicantName: 'Karthik Nair',
      email: 'karthik.n@example.edu',
      phone: '+91 9845022334',
      gender: 'male',
      dateOfBirth: new Date('2007-09-03'),
      departmentId: eceDept._id,
      courseId: btechEce._id,
      academicYearId: ayCurrent._id,
      leadSource: 'counselor',
      stage: 'applied',
      qualifyingPercentage: 88.5,
      entranceScore: 84,
      meritScore: 86.7,
      documentVerified: false,
      guardianName: 'Mohan Nair',
      guardianPhone: '+91 9845022300',
    },
  ]);

  await DigitalResource.create({
    collegeId: college._id,
    title: 'Distributed Systems Architecture Guide',
    author: 'Dr. Kavita Rao',
    category: 'Computer Science',
    resourceUrl: 'https://ocw.mit.edu',
    format: 'PDF',
  });

  await MessMenu.create({
    collegeId: college._id,
    dayOfWeek: 'Monday',
    breakfast: 'Idli Vada, Sambar, Filter Coffee',
    lunch: 'North & South Indian Thali, Curd',
    dinner: 'Chapati, Paneer Butter Masala, Jeera Rice',
  });

  await JobPosting.create({
    collegeId: college._id,
    companyName: 'Google Cloud India',
    roleTitle: 'Software Engineer (University Grad)',
    packageLpa: 28.5,
    eligibilityCgpa: 7.5,
    driveDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
    location: 'Bengaluru',
  });

  const q1 = await QuestionBank.create({
    collegeId: college._id,
    departmentId: cseDept._id,
    subjectId: subDsa._id,
    type: 'mcq',
    difficulty: 'medium',
    questionText: 'What is the worst-case time complexity of searching in a balanced Red-Black Tree?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    correctAnswer: 'O(log n)',
    marks: 5,
    createdBy: staffUser._id,
  });

  await OnlineExam.create({
    collegeId: college._id,
    departmentId: cseDept._id,
    courseId: btechCse._id,
    subjectId: subDsa._id,
    title: 'DSA Quick Assessment Quiz 1',
    durationMinutes: 20,
    totalMarks: 5,
    passingMarks: 2,
    questionCount: 1,
    questionIds: [q1._id],
    startTime: new Date(),
    endTime: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    createdBy: staffUser._id,
  });

  await Grievance.create({
    collegeId: college._id,
    departmentId: cseDept._id,
    ticketNumber: 'GRV-2026-0001',
    submittedBy: aarav.userId,
    submittedByName: 'Anonymous',
    isAnonymous: true,
    title: 'Need extended evening hours for AI Compute Lab',
    description: 'Students working on capstone projects request lab access until 8:00 PM.',
    category: 'infrastructure',
    priority: 'medium',
    status: 'open',
  });

  await StudentPortfolio.create({
    collegeId: college._id,
    studentId: aarav._id,
    userId: aarav.userId,
    headline: 'Full-Stack Developer & ML Enthusiast | B.Tech CSE',
    bio: 'Building scalable cloud-native applications and distributed systems.',
    skills: ['React', 'Node.js', 'MongoDB', 'Python', 'Docker'],
    githubUrl: 'https://github.com/edunexus-demo',
    linkedinUrl: 'https://linkedin.com/in/edunexus-demo',
    projects: [
      {
        title: 'Smart Campus IoT Telemetry',
        techStack: 'MERN, MQTT, Recharts',
        description: 'Real-time classroom energy and attendance monitoring.',
      },
    ],
  });

  await LabFacility.create({
    collegeId: college._id,
    name: 'AI & Deep Learning Compute Lab',
    roomNumber: 'CS-LAB-01',
    capacity: 45,
    equipmentSummary: '45 NVIDIA Workstation Nodes',
  });

  await StudentClub.create({
    collegeId: college._id,
    name: 'EduNexus Robotics & AI Guild',
    category: 'Technical',
    coordinatorName: 'Prof. Arjun Deshmukh',
  });

  await ScholarshipProgram.create({
    collegeId: college._id,
    name: 'Merit Excellence Tuition Grant',
    amount: 25000,
    criteria: 'CGPA >= 8.5 and 85%+ Attendance',
  });

  await CampusBranch.create({
    collegeId: college._id,
    name: 'Electronic City Main Campus',
    code: 'EC-MAIN',
    city: 'Bengaluru',
    isMainCampus: true,
  });

  console.log('[Seed] EduNexus ERP database seeded successfully.');
  if (!skipConnect) await disconnectDB();
}

// Execute when run directly via `node src/scripts/seed.js`
if (process.argv[1]?.endsWith('seed.js')) {
  seedDatabase().catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}
