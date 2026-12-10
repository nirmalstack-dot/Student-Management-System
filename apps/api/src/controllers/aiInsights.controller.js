import { ROLES } from '@edunexus/constants';
import { Student } from '../models/Student.model.js';
import { Attendance } from '../models/Attendance.model.js';
import { Mark } from '../models/Mark.model.js';
import { Submission } from '../models/Submission.model.js';
import { InsightReview } from '../models/InsightReview.model.js';
import { Department } from '../models/Department.model.js';
import { buildScopeFilter } from '../middlewares/auth.js';
import { logAudit } from '../services/audit.service.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const getAcademicInsightsController = asyncHandler(async (req, res) => {
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: req.user.roleKey === ROLES.STUDENT ? '_id' : null,
    staffField: null,
  });
  filter.status = 'active';

  const students = await Student.find(filter)
    .populate('departmentId', 'name code')
    .populate('courseId', 'name code')
    .limit(100)
    .lean();

  const studentIds = students.map((s) => s._id);
  const [attRecords, marks, submissions, reviews, departments] = await Promise.all([
    Attendance.find({ studentId: { $in: studentIds } }).lean(),
    Mark.find({ studentId: { $in: studentIds } }).lean(),
    Submission.find({ studentId: { $in: studentIds } }).lean(),
    InsightReview.find({ studentId: { $in: studentIds } }).lean(),
    Department.find(req.user.collegeId ? { collegeId: req.user.collegeId } : {}).lean(),
  ]);

  const reviewMap = new Map(reviews.map((r) => [String(r.studentId), r]));

  const studentInsights = students.map((st) => {
    const sid = String(st._id);
    const stAtt = attRecords.filter((a) => String(a.studentId) === sid);
    const presentCount = stAtt.filter((a) => ['present', 'on_duty'].includes(a.status)).length;
    const attendancePct = stAtt.length > 0 ? Number(((presentCount / stAtt.length) * 100).toFixed(1)) : 100;

    const stMarks = marks.filter((m) => String(m.studentId) === sid);
    const avgMarksPct =
      stMarks.length > 0
        ? Number(
            (
              stMarks.reduce((sum, m) => sum + ((m.totalMarks || 0) / (m.maxMarks || 100)) * 100, 0) /
              stMarks.length
            ).toFixed(1)
          )
        : 75;

    const stSubs = submissions.filter((s) => String(s.studentId) === sid);
    const lateSubs = stSubs.filter((s) => s.status === 'late').length;

    let riskScore = 10;
    const factors = [];
    const suggestions = [];

    if (attendancePct < 75) {
      riskScore += 45;
      factors.push(`Attendance is ${attendancePct}% (below 75% institutional threshold).`);
      suggestions.push('Schedule advisor check-in and attend remedial sessions.');
    } else if (attendancePct < 85) {
      riskScore += 18;
      factors.push(`Attendance is ${attendancePct}% (borderline buffer above 75%).`);
      suggestions.push('Maintain consistent class participation over the next 3 weeks.');
    }

    if (avgMarksPct < 50) {
      riskScore += 35;
      factors.push(`Internal & exam score average is ${avgMarksPct}% (needs academic support).`);
      suggestions.push('Enroll in peer tutoring and review core subject question banks.');
    } else if (avgMarksPct < 65) {
      riskScore += 15;
      factors.push(`Assessment average is ${avgMarksPct}% (moderate improvement opportunity).`);
      suggestions.push('Focus on formative practice quizzes before semester finals.');
    }

    if (lateSubs > 0) {
      riskScore += 10;
      factors.push(`${lateSubs} late coursework submission(s) recorded.`);
      suggestions.push('Use weekly timetable reminders to submit assignments early.');
    }

    if (factors.length === 0) {
      factors.push(`Strong attendance (${attendancePct}%) and assessment average (${avgMarksPct}%).`);
      suggestions.push('Eligible for advanced research projects and placement readiness tracks.');
    }

    riskScore = Math.min(100, riskScore);
    const riskLevel = riskScore >= 60 ? 'high' : riskScore >= 35 ? 'medium' : 'low';
    const existingReview = reviewMap.get(sid);

    return {
      studentId: st._id,
      studentName: st.name,
      admissionNumber: st.admissionNumber,
      departmentId: st.departmentId?._id,
      departmentName: st.departmentId?.name || '-',
      departmentCode: st.departmentId?.code || '-',
      courseName: st.courseId?.code || '-',
      attendancePct,
      avgMarksPct,
      riskScore,
      riskLevel,
      explainableFactors: factors,
      improvementSuggestions: suggestions,
      teacherReview: existingReview || {
        reviewStatus: 'pending_review',
        teacherNotes: '',
        actionPlan: '',
      },
    };
  });

  // Department comparison
  const departmentComparison = departments.map((dept) => {
    const deptItems = studentInsights.filter((s) => String(s.departmentId) === String(dept._id));
    const avgAtt =
      deptItems.length > 0
        ? Number((deptItems.reduce((sum, s) => sum + s.attendancePct, 0) / deptItems.length).toFixed(1))
        : 0;
    const avgMarks =
      deptItems.length > 0
        ? Number((deptItems.reduce((sum, s) => sum + s.avgMarksPct, 0) / deptItems.length).toFixed(1))
        : 0;
    const highRiskCount = deptItems.filter((s) => s.riskLevel === 'high').length;
    return {
      departmentId: dept._id,
      departmentCode: dept.code,
      departmentName: dept.name,
      studentsAnalyzed: deptItems.length,
      avgAttendancePct: avgAtt,
      avgMarksPct: avgMarks,
      highRiskCount,
    };
  });

  sendResponse(res, {
    message: 'Explainable academic insights generated (advisory only, pending teacher review)',
    data: {
      advisoryDisclaimer:
        'AI Insights are explainable advisory indicators only. Final academic decisions require faculty review.',
      summary: {
        totalAnalyzed: studentInsights.length,
        highRisk: studentInsights.filter((s) => s.riskLevel === 'high').length,
        mediumRisk: studentInsights.filter((s) => s.riskLevel === 'medium').length,
        lowRisk: studentInsights.filter((s) => s.riskLevel === 'low').length,
      },
      studentInsights,
      departmentComparison,
    },
  });
});

export const reviewStudentInsightController = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const { reviewStatus, teacherNotes = '', actionPlan = '', riskLevel = 'medium', riskScore = 50 } = req.body;
  const student = await Student.findById(studentId);
  if (!student) throw new AppError('Student not found', 404, 'STUDENT_NOT_FOUND');

  if (req.user.roleKey === ROLES.HOD && String(student.departmentId) !== String(req.user.departmentId)) {
    throw new AppError('Cannot review student outside your department', 403, 'DEPARTMENT_FORBIDDEN');
  }

  const review = await InsightReview.findOneAndUpdate(
    { studentId: student._id },
    {
      collegeId: student.collegeId,
      departmentId: student.departmentId,
      studentId: student._id,
      riskLevel,
      riskScore,
      reviewStatus,
      teacherNotes,
      actionPlan,
      reviewedBy: req.user._id,
      reviewedAt: new Date(),
    },
    { upsert: true, new: true }
  );

  await logAudit({
    req,
    action: 'approve',
    module: 'ai_insights',
    resourceType: 'InsightReview',
    resourceId: review._id,
    description: `Faculty reviewed AI insight for ${student.admissionNumber} (${reviewStatus})`,
  });

  sendResponse(res, { message: 'Teacher review recorded', data: review });
});
