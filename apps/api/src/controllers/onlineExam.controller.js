import { ROLES } from '@edunexus/constants';
import { ExamAttempt, OnlineExam, QuestionBank } from '../models/OnlineExam.model.js';
import { buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const listQuestionsController = asyncHandler(async (req, res) => {
  const { subjectId = '' } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: true,
    studentField: null,
    staffField: null,
    ownerField: null,
  });
  if (subjectId) filter.subjectId = subjectId;
  if (req.user.roleKey === ROLES.STUDENT) {
    throw new AppError('Students cannot browse raw question banks', 403, 'FORBIDDEN');
  }

  const questions = await QuestionBank.find(filter)
    .populate('subjectId', 'name code')
    .sort({ createdAt: -1 })
    .lean();
  sendResponse(res, { message: 'Question bank fetched', data: questions });
});

export const createQuestionController = asyncHandler(async (req, res) => {
  const question = await QuestionBank.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
    createdBy: req.user._id,
  });
  sendResponse(res, { statusCode: 201, message: 'Question added to bank', data: question });
});

export const listOnlineExamsController = asyncHandler(async (req, res) => {
  let filter;
  if (req.user.roleKey === ROLES.STUDENT) {
    filter = {
      ...(req.user.collegeId ? { collegeId: req.user.collegeId } : {}),
      ...(req.user.studentProfile?.courseId ? { courseId: req.user.studentProfile.courseId } : {}),
    };
  } else {
    filter = buildScopeFilter(req.user, {
      allowDepartmentReadForStaff: true,
      studentField: null,
      staffField: null,
      ownerField: null,
    });
  }

  const exams = await OnlineExam.find(filter)
    .populate('subjectId', 'name code')
    .populate('courseId', 'name code')
    .sort({ startTime: -1 })
    .lean();

  let attemptMap = new Map();
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id) {
    const attempts = await ExamAttempt.find({ studentId: req.user.studentProfile._id }).lean();
    attemptMap = new Map(attempts.map((a) => [String(a.examId), a]));
  }

  sendResponse(res, {
    message: 'Online exams fetched',
    data: exams.map((ex) => ({ ...ex, myAttempt: attemptMap.get(String(ex._id)) || null })),
  });
});

export const createOnlineExamController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  const bankQuestions = await QuestionBank.find({
    collegeId,
    subjectId: req.body.subjectId,
  }).lean();

  let picked = bankQuestions;
  if (req.body.randomizeQuestions) {
    picked = [...bankQuestions].sort(() => Math.random() - 0.5);
  }
  const selectedIds = picked.slice(0, req.body.questionCount || 5).map((q) => q._id);

  const exam = await OnlineExam.create({
    ...req.body,
    collegeId,
    questionIds: selectedIds,
    createdBy: req.user._id,
  });
  sendResponse(res, { statusCode: 201, message: 'Online exam created', data: exam });
});

export const startExamAttemptController = asyncHandler(async (req, res) => {
  const studentId = req.user.studentProfile?._id;
  if (!studentId) throw new AppError('Student profile required', 403, 'STUDENT_ONLY');

  const exam = await OnlineExam.findById(req.params.id).lean();
  if (!exam) throw new AppError('Online exam not found', 404, 'NOT_FOUND');

  let attempt = await ExamAttempt.findOne({ examId: exam._id, studentId });
  if (!attempt) {
    let qIds = [...(exam.questionIds || [])];
    if (exam.randomizeQuestions) qIds = qIds.sort(() => Math.random() - 0.5);

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + (exam.durationMinutes || 30) * 60 * 1000);
    attempt = await ExamAttempt.create({
      collegeId: exam.collegeId,
      examId: exam._id,
      studentId,
      assignedQuestionIds: qIds,
      startedAt,
      expiresAt,
    });
  }

  const questions = await QuestionBank.find({ _id: { $in: attempt.assignedQuestionIds } })
    .select('-correctAnswer')
    .lean();

  sendResponse(res, {
    message: 'Exam session started',
    data: { exam, attempt, questions },
  });
});

export const autoSaveAttemptController = asyncHandler(async (req, res) => {
  const attempt = await ExamAttempt.findById(req.params.attemptId);
  if (!attempt || attempt.status !== 'in_progress') {
    throw new AppError('Active attempt not found', 400, 'ATTEMPT_CLOSED');
  }
  if (
    req.user.roleKey === ROLES.STUDENT &&
    String(attempt.studentId) !== String(req.user.studentProfile?._id)
  ) {
    throw new AppError('Forbidden', 403, 'OWNERSHIP_FORBIDDEN');
  }

  attempt.answers = req.body.answers || [];
  attempt.lastSavedAt = new Date();
  await attempt.save();
  sendResponse(res, { message: 'Answers auto-saved', data: { lastSavedAt: attempt.lastSavedAt } });
});

export const submitExamAttemptController = asyncHandler(async (req, res) => {
  const attempt = await ExamAttempt.findById(req.params.attemptId);
  if (!attempt) throw new AppError('Attempt not found', 404, 'NOT_FOUND');
  if (
    req.user.roleKey === ROLES.STUDENT &&
    String(attempt.studentId) !== String(req.user.studentProfile?._id)
  ) {
    throw new AppError('Forbidden', 403, 'OWNERSHIP_FORBIDDEN');
  }

  const incomingAnswers = req.body.answers || attempt.answers;
  const questions = await QuestionBank.find({ _id: { $in: attempt.assignedQuestionIds } }).lean();
  const qMap = new Map(questions.map((q) => [String(q._id), q]));

  let autoScore = 0;
  let hasDescriptive = false;

  const gradedAnswers = incomingAnswers.map((ans) => {
    const q = qMap.get(String(ans.questionId));
    if (!q) return ans;
    if (q.type === 'mcq') {
      const isCorrect =
        String(ans.answerText || '').trim().toLowerCase() ===
        String(q.correctAnswer || '').trim().toLowerCase();
      const marksAwarded = isCorrect ? q.marks : 0;
      autoScore += marksAwarded;
      return {
        questionId: q._id,
        answerText: ans.answerText || '',
        marksAwarded,
        isCorrect,
        evaluated: true,
      };
    }
    hasDescriptive = true;
    return {
      questionId: q._id,
      answerText: ans.answerText || '',
      marksAwarded: 0,
      isCorrect: false,
      evaluated: false,
    };
  });

  attempt.answers = gradedAnswers;
  attempt.autoScore = autoScore;
  attempt.totalScore = autoScore + (attempt.manualScore || 0);
  attempt.submittedAt = new Date();
  attempt.status = hasDescriptive ? 'submitted' : 'evaluated';
  await attempt.save();

  sendResponse(res, { message: 'Exam submitted', data: attempt });
});

export const listExamAttemptsController = asyncHandler(async (req, res) => {
  const attempts = await ExamAttempt.find({ examId: req.params.id })
    .populate('studentId', 'name admissionNumber')
    .populate('answers.questionId', 'questionText type marks')
    .sort({ submittedAt: -1 })
    .lean();
  sendResponse(res, { message: 'Exam attempts fetched', data: attempts });
});

export const evaluateAttemptController = asyncHandler(async (req, res) => {
  const attempt = await ExamAttempt.findById(req.params.attemptId);
  if (!attempt) throw new AppError('Attempt not found', 404, 'NOT_FOUND');

  const { manualScores = {} } = req.body;
  let manualTotal = 0;

  attempt.answers = attempt.answers.map((ans) => {
    const qid = String(ans.questionId);
    if (manualScores[qid] !== undefined) {
      const awarded = Number(manualScores[qid]);
      manualTotal += awarded;
      return { ...ans.toObject(), marksAwarded: awarded, evaluated: true };
    }
    return ans;
  });

  attempt.manualScore = manualTotal;
  attempt.totalScore = (attempt.autoScore || 0) + manualTotal;
  attempt.status = 'evaluated';
  await attempt.save();

  sendResponse(res, { message: 'Attempt manually evaluated', data: attempt });
});
