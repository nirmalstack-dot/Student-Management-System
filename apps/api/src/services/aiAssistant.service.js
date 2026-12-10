import mongoose from 'mongoose';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { hasPermission } from '@edunexus/shared';
import { Student } from '../models/Student.model.js';
import { Attendance } from '../models/Attendance.model.js';
import { Department } from '../models/Department.model.js';
import { Result } from '../models/Result.model.js';
import { FeeStructure } from '../models/FeeStructure.model.js';
import { Payment } from '../models/Payment.model.js';
import { Examination } from '../models/Examination.model.js';
import { Assignment } from '../models/Assignment.model.js';
import { Submission } from '../models/Submission.model.js';
import { logAudit } from './audit.service.js';

export async function runRbacAiQuery(user, promptText = '', req = null) {
  const q = String(promptText || '').trim().toLowerCase();
  const roleKey = user.roleKey;
  const isStudent = roleKey === ROLES.STUDENT;
  const isParent = roleKey === ROLES.PARENT;

  const collegeMatch =
    roleKey !== ROLES.SUPER_ADMIN && user.collegeId
      ? { collegeId: new mongoose.Types.ObjectId(user.collegeId) }
      : {};
  const deptMatch =
    roleKey === ROLES.HOD && user.departmentId
      ? { ...collegeMatch, departmentId: new mongoose.Types.ObjectId(user.departmentId) }
      : collegeMatch;

  let responsePayload = null;

  // 1. Student / Parent personal queries
  if (isStudent || isParent) {
    const targetStudentId = isStudent
      ? user.studentProfile?._id
      : user.parentProfile?.verifiedStudentIds?.[0];

    if (!targetStudentId) {
      return {
        answer: 'No linked student profile was found for your account.',
        cards: [],
        tableData: [],
        suggestedFollowUps: [],
      };
    }

    if (q.includes('all student') || q.includes('pending fee student') || q.includes('lowest attendance department')) {
      return {
        answer:
          'Access Denied by RBAC: Your account is scoped strictly to your own/linked student records and cannot query institution-wide or peer student data.',
        denied: true,
        cards: [],
        tableData: [],
        suggestedFollowUps: ['Show my attendance', 'Explain my published results', 'Show upcoming exams'],
      };
    }

    if (q.includes('attendance')) {
      const records = await Attendance.find({ studentId: targetStudentId }).populate('subjectId', 'name code').lean();
      const present = records.filter((r) => ['present', 'on_duty'].includes(r.status)).length;
      const pct = records.length > 0 ? Number(((present / records.length) * 100).toFixed(1)) : 0;
      responsePayload = {
        answer: `Your overall attendance is **${pct}%** (${present} present out of ${records.length} recorded sessions).${pct < 75 ? ' Warning: Attendance is below the 75% threshold.' : ' You meet the 75% institutional requirement.'}`,
        cards: [
          { label: 'Attendance %', value: `${pct}%` },
          { label: 'Sessions Present', value: `${present}/${records.length}` },
        ],
        tableData: records.slice(0, 8).map((r) => ({
          Date: r.dateKey,
          Subject: r.subjectId?.code || '-',
          Status: r.status,
        })),
        suggestedFollowUps: ['Explain my published results', 'Show upcoming exams', 'Show pending assignments'],
      };
    } else if (q.includes('result') || q.includes('cgpa') || q.includes('sgpa') || q.includes('mark')) {
      const results = await Result.find({ studentId: targetStudentId, isPublished: true })
        .populate('examinationId', 'name')
        .sort({ semesterNumber: -1 })
        .lean();
      if (!results.length) {
        responsePayload = {
          answer: 'No published examination results are available for your profile yet.',
          cards: [],
          tableData: [],
          suggestedFollowUps: ['Show my attendance', 'Show upcoming exams'],
        };
      } else {
        const latest = results[0];
        responsePayload = {
          answer: `In **${latest.examinationId?.name || 'Latest Semester'}**, your SGPA is **${latest.sgpa}** and cumulative CGPA is **${latest.cgpa}** (${latest.resultStatus.toUpperCase()}).`,
          cards: [
            { label: 'Latest SGPA', value: latest.sgpa },
            { label: 'Cumulative CGPA', value: latest.cgpa },
            { label: 'Status', value: latest.resultStatus.toUpperCase() },
          ],
          tableData: (latest.subjects || []).map((s) => ({
            Code: s.subjectCode,
            Subject: s.subjectName,
            Marks: `${s.totalMarks}/${s.maxMarks}`,
            Grade: s.grade,
          })),
          suggestedFollowUps: ['Show my attendance', 'Show pending assignments'],
        };
      }
    } else if (q.includes('exam')) {
      const student = await Student.findById(targetStudentId).lean();
      const exams = await Examination.find({ courseId: student?.courseId }).sort({ startDate: 1 }).lean();
      responsePayload = {
        answer: `Found **${exams.length}** examination(s) for your enrolled course.`,
        cards: [{ label: 'Scheduled Exams', value: exams.length }],
        tableData: exams.map((e) => ({
          Exam: e.name,
          Code: e.code,
          Type: e.type,
          StartDate: new Date(e.startDate).toDateString(),
          Status: e.status,
        })),
        suggestedFollowUps: ['Explain my published results', 'Show my attendance'],
      };
    } else {
      const student = await Student.findById(targetStudentId).lean();
      const assignments = await Assignment.find({
        ...(student?.sectionId ? { sectionId: student.sectionId } : { courseId: student?.courseId }),
        status: 'active',
      }).populate('subjectId', 'code name').lean();
      const subs = await Submission.find({ studentId: targetStudentId }).lean();
      const submittedIds = new Set(subs.map((s) => String(s.assignmentId)));
      const pending = assignments.filter((a) => !submittedIds.has(String(a._id)));
      responsePayload = {
        answer: `You have **${pending.length}** pending assignment(s) out of ${assignments.length} active coursework items.`,
        cards: [{ label: 'Pending Assignments', value: pending.length }],
        tableData: pending.map((a) => ({
          Title: a.title,
          Subject: a.subjectId?.code || '-',
          DueDate: new Date(a.dueDate).toDateString(),
        })),
        suggestedFollowUps: ['Show my attendance', 'Explain my published results', 'Show upcoming exams'],
      };
    }
  } else {
    // 2. Admin / Sub Admin / HOD / Staff institutional queries
    if (q.includes('fee')) {
      if (!hasPermission(user, MODULES.FEES, ACTIONS.READ)) {
        return {
          answer: 'Access Denied by RBAC: You lack fees:read permission to inspect student fee ledgers.',
          denied: true,
          cards: [],
          tableData: [],
          suggestedFollowUps: [],
        };
      }
      const students = await Student.find({ ...deptMatch, status: 'active' }).populate('courseId', 'code').lean();
      const structures = await FeeStructure.find({ ...collegeMatch, status: 'active' }).lean();
      const payments = await Payment.find(deptMatch).lean();

      const pendingRows = [];
      for (const st of students) {
        const fs = structures.find(
          (f) => String(f.courseId) === String(st.courseId?._id) && f.semesterNumber === st.semesterNumber
        );
        if (!fs) continue;
        const paid = payments
          .filter((p) => String(p.studentId) === String(st._id) && String(p.feeStructureId) === String(fs._id))
          .reduce((s, p) => s + p.amountPaid + (p.concessionAmount || 0), 0);
        const due = Math.max(0, fs.totalAmount - paid);
        if (due > 0) {
          pendingRows.push({
            Student: st.name,
            AdmissionID: st.admissionNumber,
            Course: st.courseId?.code || '-',
            PendingINR: due,
          });
        }
      }
      responsePayload = {
        answer: `Identified **${pendingRows.length}** student(s) with pending fee balances within your permitted scope.`,
        cards: [{ label: 'Pending Fee Students', value: pendingRows.length }],
        tableData: pendingRows,
        suggestedFollowUps: ['Which department has the lowest attendance?', 'Generate academic performance summary'],
      };
    } else if (q.includes('lowest attendance') || q.includes('department')) {
      if (!hasPermission(user, MODULES.ATTENDANCE, ACTIONS.READ)) {
        return {
          answer: 'Access Denied by RBAC: Missing attendance:read permission.',
          denied: true,
          cards: [],
          tableData: [],
          suggestedFollowUps: [],
        };
      }
      const agg = await Attendance.aggregate([
        { $match: deptMatch },
        {
          $group: {
            _id: '$departmentId',
            total: { $sum: 1 },
            present: { $sum: { $cond: [{ $in: ['$status', ['present', 'on_duty']] }, 1, 0] } },
          },
        },
        { $lookup: { from: 'departments', localField: '_id', foreignField: '_id', as: 'dept' } },
        { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
      ]);

      const ranked = agg
        .map((a) => ({
          Department: a.dept?.name || 'Department',
          Sessions: a.total,
          AttendancePct: a.total > 0 ? Number(((a.present / a.total) * 100).toFixed(1)) : 0,
        }))
        .sort((a, b) => a.AttendancePct - b.AttendancePct);

      const lowest = ranked[0];
      responsePayload = {
        answer: lowest
          ? `**${lowest.Department}** currently has the lowest attendance rate at **${lowest.AttendancePct}%** across ${lowest.Sessions} recorded sessions.`
          : 'No department attendance records are available yet.',
        cards: lowest ? [{ label: 'Lowest Attendance Dept', value: `${lowest.Department} (${lowest.AttendancePct}%)` }] : [],
        tableData: ranked,
        suggestedFollowUps: ['Show pending fee students', 'Generate academic performance summary'],
      };
    } else if (q.includes('assignment')) {
      const assignments = await Assignment.find({ ...deptMatch, status: 'active' }).populate('subjectId', 'code').lean();
      const students = await Student.find({ ...deptMatch, status: 'active' }).lean();
      const subs = await Submission.find({ assignmentId: { $in: assignments.map((a) => a._id) } }).lean();
      const rows = [];
      for (const a of assignments) {
        const subSet = new Set(subs.filter((s) => String(s.assignmentId) === String(a._id)).map((s) => String(s.studentId)));
        const missing = students.filter((st) => (!a.sectionId || String(st.sectionId) === String(a.sectionId)) && !subSet.has(String(st._id)));
        for (const m of missing) {
          rows.push({ Student: m.name, AdmissionID: m.admissionNumber, Assignment: a.title, Subject: a.subjectId?.code || '-' });
        }
      }
      responsePayload = {
        answer: `Found **${rows.length}** pending assignment submission(s) across ${assignments.length} active assignments.`,
        cards: [{ label: 'Pending Submissions', value: rows.length }],
        tableData: rows.slice(0, 15),
        suggestedFollowUps: ['Show pending fee students', 'Generate academic performance summary'],
      };
    } else {
      const results = await Result.find({ ...deptMatch, isPublished: true }).populate('departmentId', 'name code').lean();
      const avgSgpa = results.length
        ? Number((results.reduce((s, r) => s + (r.sgpa || 0), 0) / results.length).toFixed(2))
        : 0;
      const passCount = results.filter((r) => r.resultStatus === 'pass').length;
      const passRate = results.length ? Number(((passCount / results.length) * 100).toFixed(1)) : 0;

      responsePayload = {
        answer: `Academic Performance Summary (Scope: **${roleKey.toUpperCase()}**): Across **${results.length}** published transcripts, average SGPA is **${avgSgpa}** with a **${passRate}%** pass rate.`,
        cards: [
          { label: 'Published Transcripts', value: results.length },
          { label: 'Average SGPA', value: avgSgpa },
          { label: 'Pass Rate', value: `${passRate}%` },
        ],
        tableData: results.slice(0, 10).map((r) => ({
          Department: r.departmentId?.code || '-',
          Semester: r.semesterNumber,
          SGPA: r.sgpa,
          CGPA: r.cgpa,
          Status: r.resultStatus,
        })),
        suggestedFollowUps: ['Show pending fee students', 'Which department has the lowest attendance?', 'Find students with pending assignments'],
      };
    }
  }

  await logAudit({
    req,
    actor: user,
    action: 'read',
    module: 'ai_assistant',
    description: `AI Assistant query (${roleKey}): "${promptText.slice(0, 80)}"`,
  });

  return {
    ...responsePayload,
    scopeApplied: `${roleKey}${user.departmentId ? ' (department scoped)' : ''}`,
  };
}
