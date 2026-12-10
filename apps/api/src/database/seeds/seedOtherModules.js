import { ADMISSION_STAGES, ROLES } from '@edunexus/constants';
import { AdmissionApplication } from '../../models/AdmissionApplication.model.js';
import { AuditLog } from '../../models/AuditLog.model.js';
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
import { CertificateRequest } from '../../models/CampusService.model.js';
import { Grievance } from '../../models/Grievance.model.js';
import { InsightReview } from '../../models/InsightReview.model.js';
import { Leave } from '../../models/LeaveAndComplaint.model.js';
import { ExamAttempt, OnlineExam, QuestionBank } from '../../models/OnlineExam.model.js';
import { ParentMeeting, ParentMessage } from '../../models/ParentPortal.model.js';
import { ApiIntegration } from '../../models/Saas.model.js';
import { StudentPortfolio } from '../../models/StudentPortfolio.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedOtherModules(
  collegeId,
  academicYears,
  adminUser,
  deptByCode,
  courseByDeptCode,
  subjectsByDeptCode,
  hodUserByDeptCode,
  staffByDeptCode,
  studentsByDeptCode,
  allStudents,
  parents
) {
  const { ayCurrent } = academicYears;

  // 1. Admission CRM Applications (12 across all stages)
  const existingAdm = await AdmissionApplication.countDocuments({ collegeId });
  if (existingAdm === 0) {
    const stages = [
      ADMISSION_STAGES.ENQUIRY,
      ADMISSION_STAGES.APPLIED,
      ADMISSION_STAGES.DOC_VERIFICATION,
      ADMISSION_STAGES.MERIT_LISTED,
      ADMISSION_STAGES.APPROVED,
    ];
    for (let i = 0; i < 12; i++) {
      const cfg = DEPARTMENTS_CONFIG[i % DEPARTMENTS_CONFIG.length];
      const qual = 78 + (i * 1.5);
      const ent = 74 + (i * 1.8);
      await AdmissionApplication.create({
        collegeId,
        applicationNumber: `APP2026${String(i + 1).padStart(4, '0')}`,
        applicantName: `Applicant ${cfg.code} #${i + 1}`,
        email: `applicant.${cfg.code.toLowerCase()}${i + 1}@example.test`,
        phone: `+91 987100${String(i + 1).padStart(4, '0')}`,
        gender: i % 2 === 0 ? 'female' : 'male',
        dateOfBirth: new Date('2007-06-15'),
        departmentId: deptByCode.get(cfg.code)._id,
        courseId: courseByDeptCode.get(cfg.code)._id,
        academicYearId: ayCurrent._id,
        leadSource: ['website', 'walk_in', 'referral', 'counselor', 'campaign'][i % 5],
        stage: stages[i % stages.length],
        qualifyingPercentage: qual,
        entranceScore: ent,
        meritScore: Number((0.6 * qual + 0.4 * ent).toFixed(2)),
        documentVerified: i % 5 >= 2,
        guardianName: `Parent of Applicant ${i + 1}`,
        guardianPhone: `+91 987200${String(i + 1).padStart(4, '0')}`,
      });
    }
  }

  // 2. Leaves (Staff & Students)
  if ((await Leave.countDocuments({ collegeId })) === 0) {
    for (let i = 0; i < 6; i++) {
      const cfg = DEPARTMENTS_CONFIG[i];
      const staff = (staffByDeptCode.get(cfg.code) || [])[0];
      const student = (studentsByDeptCode.get(cfg.code) || [])[0];
      if (staff) {
        await Leave.create({
          collegeId,
          departmentId: staff.departmentId,
          applicantId: staff.userId,
          applicantRole: ROLES.STAFF,
          applicantName: staff.name,
          leaveType: i % 2 === 0 ? 'academic' : 'casual',
          startDate: new Date(Date.now() + 2 * 86400000),
          endDate: new Date(Date.now() + 4 * 86400000),
          reason: 'Attending IEEE National Faculty Development Workshop',
          status: i < 2 ? 'pending' : 'approved',
        });
      }
      if (student) {
        await Leave.create({
          collegeId,
          departmentId: student.departmentId,
          applicantId: student.userId,
          applicantRole: ROLES.STUDENT,
          applicantName: student.name,
          leaveType: 'sick',
          startDate: new Date(Date.now() - 2 * 86400000),
          endDate: new Date(Date.now() - 1 * 86400000),
          reason: 'Medical rest advisory',
          status: i < 3 ? 'pending' : 'approved',
        });
      }
    }
  }

  // 3. Grievances (Named + Anonymous)
  if ((await Grievance.countDocuments({ collegeId })) === 0) {
    for (let i = 0; i < 6; i++) {
      const st = allStudents[i * 10];
      const isAnon = i % 2 === 0;
      await Grievance.create({
        collegeId,
        departmentId: st.departmentId,
        ticketNumber: `GRV-2026-${String(i + 1).padStart(4, '0')}`,
        submittedBy: st.userId,
        submittedByName: isAnon ? 'Anonymous' : st.name,
        isAnonymous: isAnon,
        title: [
          'Extended evening access for Research Compute Lab',
          'Wi-Fi bandwidth upgrade needed in Hostel Block B',
          'Library reference copy replenishment request',
          'Transport Bus 02 morning timing adjustment',
          'Clarity on elective registration window',
          'Auditorium acoustic calibration for symposium',
        ][i],
        description: 'Submitted via EduNexus Student Grievance Redressal portal for review.',
        category: ['infrastructure', 'hostel', 'academic', 'transport', 'academic', 'infrastructure'][i],
        priority: ['medium', 'high', 'low', 'medium', 'critical', 'low'][i],
        status: i < 2 ? 'open' : i < 4 ? 'in_progress' : 'resolved',
      });
    }
  }

  // 4. Certificates (Bonafide, Transfer, Conduct, Study, No Due)
  if ((await CertificateRequest.countDocuments({ collegeId })) === 0) {
    const types = ['bonafide', 'transfer', 'conduct', 'study', 'no_due'];
    for (let i = 0; i < types.length; i++) {
      const st = allStudents[i * 5];
      const isIssued = i < 2;
      await CertificateRequest.create({
        collegeId,
        studentId: st._id,
        certificateType: types[i],
        purpose: `Official ${types[i].replace('_', ' ')} verification requirement`,
        certificateNumber: isIssued ? `CERT-2026-${String(90001 + i)}` : '',
        status: isIssued ? 'issued' : 'pending',
        issuedAt: isIssued ? new Date() : null,
        issuedBy: isIssued ? adminUser._id : null,
      });
    }
  }

  // 5. Student Portfolios (top student per department)
  if ((await StudentPortfolio.countDocuments({ collegeId })) === 0) {
    for (const cfg of DEPARTMENTS_CONFIG) {
      const st = (studentsByDeptCode.get(cfg.code) || [])[0];
      if (!st) continue;
      await StudentPortfolio.create({
        collegeId,
        studentId: st._id,
        userId: st.userId,
        headline: `${cfg.code} Honors Scholar & Full-Stack Builder`,
        bio: `Passionate ${cfg.name} undergraduate building real-world engineering solutions.`,
        skills: cfg.code === 'MBA' ? ['Financial Modeling', 'SQL', 'Power BI', 'Strategy'] : ['React', 'Node.js', 'Python', 'MongoDB', 'Docker'],
        githubUrl: `https://github.com/edunexus-${cfg.code.toLowerCase()}`,
        linkedinUrl: `https://linkedin.com/in/edunexus-${cfg.code.toLowerCase()}`,
        projects: [
          {
            title: `${cfg.code} Capstone Analytics Platform`,
            techStack: 'MERN, Recharts, Tailwind CSS',
            description: 'End-to-end capstone project with live telemetry.',
          },
        ],
        internships: [
          {
            company: 'NovaCloud Technologies',
            role: 'Summer Intern',
            duration: 'May 2026 – Jul 2026',
            description: 'Contributed to production APIs and automated test suites.',
          },
        ],
        achievements: ['Dean Merit List 2026', 'Smart Campus Hackathon Finalist'],
      });
    }
  }

  // 6. Online Exams & Question Bank
  if ((await OnlineExam.countDocuments({ collegeId })) === 0) {
    for (const cfg of DEPARTMENTS_CONFIG.slice(0, 4)) {
      const dept = deptByCode.get(cfg.code);
      const course = courseByDeptCode.get(cfg.code);
      const subject = (subjectsByDeptCode.get(cfg.code) || [])[0];
      const staff = (staffByDeptCode.get(cfg.code) || [])[0];
      if (!subject || !staff) continue;

      const q1 = await QuestionBank.create({
        collegeId,
        departmentId: dept._id,
        subjectId: subject._id,
        type: 'mcq',
        difficulty: 'medium',
        questionText: `Core concept verification question for ${subject.name} (${subject.code})?`,
        options: ['Option A (Optimal)', 'Option B', 'Option C', 'Option D'],
        correctAnswer: 'Option A (Optimal)',
        marks: 5,
        createdBy: staff.userId,
      });
      const q2 = await QuestionBank.create({
        collegeId,
        departmentId: dept._id,
        subjectId: subject._id,
        type: 'descriptive',
        difficulty: 'hard',
        questionText: `Explain architectural trade-offs in ${subject.name} with a real-world example.`,
        marks: 10,
        createdBy: staff.userId,
      });

      const exam = await OnlineExam.create({
        collegeId,
        departmentId: dept._id,
        courseId: course._id,
        subjectId: subject._id,
        title: `${subject.code} Online Practice & Quiz`,
        durationMinutes: 25,
        totalMarks: 15,
        passingMarks: 6,
        questionCount: 2,
        questionIds: [q1._id, q2._id],
        startTime: new Date(),
        endTime: new Date(Date.now() + 14 * 86400000),
        status: 'active',
        createdBy: staff.userId,
      });

      const stu = (studentsByDeptCode.get(cfg.code) || [])[2];
      if (stu) {
        await ExamAttempt.create({
          collegeId,
          examId: exam._id,
          studentId: stu._id,
          assignedQuestionIds: [q1._id, q2._id],
          answers: [
            { questionId: q1._id, answerText: 'Option A (Optimal)', marksAwarded: 5, isCorrect: true, evaluated: true },
            { questionId: q2._id, answerText: 'Detailed explanation of design trade-offs.', marksAwarded: 8, isCorrect: false, evaluated: true },
          ],
          expiresAt: new Date(Date.now() + 25 * 60000),
          submittedAt: new Date(),
          autoScore: 5,
          manualScore: 8,
          totalScore: 13,
          status: 'evaluated',
        });
      }
    }
  }

  // 7. Parent Meetings & Messages
  if ((await ParentMeeting.countDocuments({ collegeId })) === 0 && parents.length > 0) {
    const p0 = parents[0];
    const stu0 = p0.linkedStudents[0]?.studentId;
    const staff0 = (staffByDeptCode.get('CSE') || [])[0];
    if (stu0 && staff0) {
      await ParentMeeting.create({
        collegeId,
        parentUserId: p0.userId,
        studentId: stu0,
        staffId: staff0._id,
        scheduledAt: new Date(Date.now() + 3 * 86400000),
        topic: 'Mid-semester academic & attendance review',
        mode: 'in_person',
        status: 'confirmed',
      });
      await ParentMessage.create({
        collegeId,
        parentUserId: p0.userId,
        staffId: staff0._id,
        studentId: stu0,
        senderUserId: p0.userId,
        senderName: p0.name,
        senderRole: ROLES.PARENT,
        message: 'Hello Professor, checking in on upcoming lab viva preparation.',
      });
    }
  }

  // 8. Campus Operations (Labs, Inventory, Visitors, Clubs, Feedback, Research, Scholarships, Expenses, Lost & Found)
  if ((await LabFacility.countDocuments({ collegeId })) === 0) {
    await LabFacility.insertMany([
      { collegeId, name: 'AI & Deep Learning Compute Lab', roomNumber: 'CS-LAB-01', capacity: 45, equipmentSummary: '45 NVIDIA RTX Workstations' },
      { collegeId, name: 'VLSI & Embedded Systems Lab', roomNumber: 'EC-LAB-02', capacity: 40, equipmentSummary: 'FPGA Kits & Logic Analyzers' },
      { collegeId, name: 'CAD/CAM & Robotics Center', roomNumber: 'ME-LAB-01', capacity: 35, equipmentSummary: 'CNC Trainers & 6-Axis Cobot' },
    ]);

    await InventoryItem.insertMany([
      { collegeId, itemName: 'Dell Precision Workstation', sku: 'INV-IT-101', category: 'IT Hardware', quantity: 60, unitCost: 95000 },
      { collegeId, itemName: 'Smart Interactive Projector', sku: 'INV-AV-204', category: 'Classroom AV', quantity: 24, unitCost: 48000 },
    ]);

    await CampusVisitor.insertMany([
      { collegeId, visitorName: 'S. Natarajan', phone: '+91 9845099881', hostName: 'Dr. Anand Rajagopal', purpose: 'NAAC Accreditation Inspection', badgeNumber: 'VIS-1001' },
      { collegeId, visitorName: 'Meenakshi Iyer', phone: '+91 9845099882', hostName: 'Placement Cell', purpose: 'Campus Recruitment Pre-Placement Talk', badgeNumber: 'VIS-1002' },
    ]);

    await StudentClub.insertMany([
      { collegeId, name: 'EduNexus Robotics & AI Guild', category: 'Technical', coordinatorName: 'CSE & AIDS Faculty', memberUserIds: [allStudents[0].userId, allStudents[1].userId] },
      { collegeId, name: 'FinTech & Entrepreneurship Cell', category: 'Business', coordinatorName: 'MBA Faculty', memberUserIds: [allStudents[105].userId] },
    ]);

    await CampusFeedback.insertMany([
      { collegeId, targetType: 'course', targetName: 'Data Structures & Algorithms', rating: 5, comments: 'Practical lab sessions are very clear.', submittedBy: allStudents[0].userId },
      { collegeId, targetType: 'facility', targetName: 'Central Library', rating: 5, comments: 'Digital library resources and quiet zones are great.', submittedBy: allStudents[1].userId },
    ]);

    await ResearchProject.insertMany([
      { collegeId, title: 'Edge-AI Traffic Optimization for Smart Campuses', principalInvestigator: hodUserByDeptCode.get('AIDS').name, fundingAgency: 'DST Innovation Grant', grantAmount: 1250000, status: 'ongoing' },
      { collegeId, title: 'Microgrid Solar Load Balancing Controller', principalInvestigator: hodUserByDeptCode.get('EEE').name, fundingAgency: 'CleanEnergy India', grantAmount: 850000, status: 'ongoing' },
    ]);

    await ScholarshipProgram.insertMany([
      { collegeId, name: 'Merit Excellence Tuition Grant', amount: 25000, criteria: 'CGPA >= 8.5 & Attendance >= 85%', applicantStudentIds: [allStudents[5]._id] },
      { collegeId, name: 'STEM Women Leadership Scholarship', amount: 30000, criteria: 'Top female rankers across UG programs', applicantStudentIds: [allStudents[1]._id] },
    ]);

    await CollegeExpense.insertMany([
      { collegeId, title: 'Annual Cloud Lab GPU Cluster Renewal', category: 'Infrastructure', amount: 450000, vendor: 'CloudInfra India', status: 'approved', recordedBy: adminUser._id },
      { collegeId, title: 'Tech Fest & National Hackathon Sponsorship Pool', category: 'Events', amount: 180000, vendor: 'Campus Events Desk', status: 'pending', recordedBy: adminUser._id },
    ]);

    await LostFoundItem.insertMany([
      { collegeId, itemName: 'TI-84 Scientific Calculator', reportType: 'found', location: 'ECE Block Room 102', contactInfo: 'Campus Security Desk', status: 'open', reportedBy: adminUser._id },
      { collegeId, itemName: 'Blue Laptop Sleeve', reportType: 'lost', location: 'Central Cafeteria', contactInfo: allStudents[0].phone, status: 'open', reportedBy: allStudents[0].userId },
    ]);
  }

  // 9. AI Academic Insight Teacher Reviews + Audit Logs + SaaS Integration
  if ((await InsightReview.countDocuments({ collegeId })) === 0) {
    await InsightReview.create({
      collegeId,
      departmentId: allStudents[0].departmentId,
      studentId: allStudents[0]._id,
      riskLevel: 'high',
      riskScore: 65,
      reviewStatus: 'intervention_planned',
      teacherNotes: 'Reviewed low attendance (~64%) with student; medical recovery documented.',
      actionPlan: 'Weekly check-in with faculty advisor for 4 weeks.',
      reviewedBy: hodUserByDeptCode.get('CSE')._id,
      reviewedAt: new Date(),
    });
  }

  if ((await ApiIntegration.countDocuments({ collegeId })) === 0) {
    await ApiIntegration.create({
      collegeId,
      name: 'Campus Biometric & RFID Gateway',
      keyPrefix: 'ednx_live_demo',
      keyHash: 'seeded_placeholder_hash_non_active',
      scopes: ['attendance:write', 'students:read'],
      isActive: true,
      createdBy: adminUser._id,
    });
  }

  if ((await AuditLog.countDocuments({ collegeId })) === 0) {
    await AuditLog.insertMany([
      {
        actorId: adminUser._id,
        actorName: adminUser.name,
        actorRole: ROLES.ADMIN,
        action: 'create',
        module: 'academics',
        collegeId,
        status: 'success',
        description: 'Initialized Academic Year 2026-2027 across 8 departments',
      },
      {
        actorId: adminUser._id,
        actorName: adminUser.name,
        actorRole: ROLES.ADMIN,
        action: 'approve',
        module: 'results',
        collegeId,
        status: 'success',
        description: 'Published semester examination results for all 8 departments',
      },
    ]);
  }
}
