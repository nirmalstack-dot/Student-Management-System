import { ROLES } from '@edunexus/constants';
import {
  Announcement,
  Notification,
  NotificationTemplate,
  ScheduledMessage,
} from '../../models/Communication.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedNotificationsAndAnnouncements(
  collegeId,
  adminUser,
  deptByCode,
  hodUserByDeptCode,
  staffByDeptCode,
  allStudents,
  parents
) {
  const existingNotifs = await Notification.countDocuments({ collegeId });
  if (existingNotifs >= 50) {
    return { notificationsCount: existingNotifs };
  }

  const notifDocs = [];
  const categories = ['system', 'attendance', 'exam', 'result', 'fee', 'assignment', 'announcement'];

  // 1. Admin & HOD & Parent notifications
  notifDocs.push(
    {
      collegeId,
      userId: adminUser._id,
      title: 'Academic Year 2026-2027 Active',
      message: 'All 8 departments, 120 student enrollments, and fee structures are live.',
      category: 'system',
      link: '/dashboard',
      isRead: false,
    },
    {
      collegeId,
      userId: adminUser._id,
      title: 'Model Exam Marks Pending Approval',
      message: 'Department HODs are verifying Model Examination submissions prior to publication.',
      category: 'exam',
      link: '/examinations',
      isRead: false,
    }
  );

  for (const [code, hodUser] of hodUserByDeptCode.entries()) {
    notifDocs.push(
      {
        collegeId,
        userId: hodUser._id,
        title: `${code} Marks Verification Queue`,
        message: `5 internal/model mark entries in ${code} require HOD verification.`,
        category: 'exam',
        link: '/examinations',
        isRead: false,
      },
      {
        collegeId,
        userId: hodUser._id,
        title: `${code} Attendance Shortage Summary`,
        message: '2 students in your department are currently below the 75% attendance threshold.',
        category: 'attendance',
        link: '/smart-attendance',
        isRead: true,
        readAt: new Date(),
      }
    );
  }

  for (const p of parents) {
    notifDocs.push({
      collegeId,
      userId: p.userId,
      title: 'Parent Portal: Semester Progress Available',
      message: 'View your child attendance, published semester results, and fee ledger.',
      category: 'result',
      link: '/parent-portal',
      isRead: false,
    });
  }

  // Staff notifications
  for (const cfg of DEPARTMENTS_CONFIG) {
    const staffList = staffByDeptCode.get(cfg.code) || [];
    if (staffList[0]) {
      notifDocs.push({
        collegeId,
        userId: staffList[0].userId,
        title: `Timetable & Assignment Reminder (${cfg.code})`,
        message: 'Review recent student coursework submissions and mark attendance for Period 1.',
        category: 'assignment',
        link: '/assignments',
        isRead: false,
      });
    }
  }

  // Student notifications (first 40 students)
  for (let i = 0; i < Math.min(40, allStudents.length); i++) {
    const st = allStudents[i];
    const cat = categories[i % categories.length];
    notifDocs.push({
      collegeId,
      userId: st.userId,
      title:
        cat === 'fee'
          ? 'Semester Fee Reminder'
          : cat === 'result'
            ? 'Semester Results Published'
            : cat === 'attendance'
              ? 'Monthly Attendance Update'
              : 'New Campus Coursework & Notice',
      message: `Hello ${st.firstName || st.name}, please review your ${cat} update on your EduNexus dashboard.`,
      category: cat,
      link: cat === 'fee' ? '/fees' : cat === 'result' ? '/results' : '/dashboard',
      isRead: i % 3 === 0,
      readAt: i % 3 === 0 ? new Date() : null,
    });
  }

  await Notification.insertMany(notifDocs);

  // Announcements (College-wide, Department-specific, Student-specific, Staff-specific)
  const existingAnn = await Announcement.countDocuments({ collegeId });
  if (existingAnn === 0) {
    await Announcement.insertMany([
      {
        collegeId,
        title: 'Academic Calendar & Semester Examination Schedule 2026-2027',
        content: 'End-semester examinations will commence in two weeks. Students must maintain >= 75% attendance and clear fee dues.',
        category: 'examination',
        targetRoles: [],
        isPinned: true,
        publishedBy: adminUser._id,
      },
      {
        collegeId,
        departmentId: deptByCode.get('CSE')._id,
        title: 'CSE National Hackathon & Coding Qualifier',
        content: 'All CSE and AIDS students can register their 4-member teams before Friday 5:00 PM.',
        category: 'event',
        targetRoles: [ROLES.STUDENT, ROLES.STAFF],
        publishedBy: hodUserByDeptCode.get('CSE')._id,
      },
      {
        collegeId,
        title: 'Faculty Research Grant Submission Window Open',
        content: 'All department faculty members are invited to submit seed grant proposals to the R&D cell.',
        category: 'academic',
        targetRoles: [ROLES.STAFF, ROLES.HOD],
        publishedBy: adminUser._id,
      },
      {
        collegeId,
        title: 'Scholarship & Merit Tuition Concession Verification',
        content: 'Eligible students should upload income and merit certificates under Student Profile Documents.',
        category: 'fee',
        targetRoles: [ROLES.STUDENT, ROLES.PARENT],
        publishedBy: adminUser._id,
      },
    ]);

    await NotificationTemplate.insertMany([
      {
        collegeId,
        name: 'Fee Due Reminder',
        channel: 'whatsapp',
        subject: 'EduNexus Fee Payment Reminder',
        body: 'Dear Parent/Student, please settle pending semester tuition dues before the due date.',
        createdBy: adminUser._id,
      },
      {
        collegeId,
        name: 'Attendance Shortage Alert',
        channel: 'email',
        subject: 'Attendance Below 75% Advisory',
        body: 'Your cumulative attendance is below 75%. Please meet your faculty advisor immediately.',
        createdBy: adminUser._id,
      },
    ]);

    await ScheduledMessage.create({
      collegeId,
      title: 'Mid-Term Academic Review Reminder',
      body: 'All departments are requested to finalize internal assessment marks.',
      channels: ['in_app', 'email'],
      targetRoles: [ROLES.STAFF, ROLES.HOD],
      scheduledFor: new Date(),
      status: 'sent',
      recipientCount: 48,
      deliveryLog: 'Dispatched via [in_app, email] to 48 faculty & HOD recipients',
      createdBy: adminUser._id,
    });
  }

  return { notificationsCount: notifDocs.length };
}
