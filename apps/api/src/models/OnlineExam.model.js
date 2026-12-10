import mongoose from 'mongoose';

const questionBankSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    type: { type: String, enum: ['mcq', 'descriptive'], default: 'mcq' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    questionText: { type: String, required: true },
    options: { type: [String], default: [] },
    correctAnswer: { type: String, default: '' },
    marks: { type: Number, default: 5, min: 1 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const QuestionBank = mongoose.model('QuestionBank', questionBankSchema);

const onlineExamSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    title: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, default: 30 },
    totalMarks: { type: Number, default: 50 },
    passingMarks: { type: Number, default: 20 },
    questionCount: { type: Number, default: 5 },
    randomizeQuestions: { type: Boolean, default: true },
    questionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'QuestionBank' }],
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    status: { type: String, enum: ['scheduled', 'active', 'completed'], default: 'active' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const OnlineExam = mongoose.model('OnlineExam', onlineExamSchema);

const attemptAnswerSubSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, ref: 'QuestionBank', required: true },
    answerText: { type: String, default: '' },
    marksAwarded: { type: Number, default: 0 },
    isCorrect: { type: Boolean, default: false },
    evaluated: { type: Boolean, default: false },
  },
  { _id: false }
);

const examAttemptSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    examId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineExam', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    assignedQuestionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'QuestionBank' }],
    answers: { type: [attemptAnswerSubSchema], default: [] },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    lastSavedAt: { type: Date, default: Date.now },
    submittedAt: { type: Date, default: null },
    autoScore: { type: Number, default: 0 },
    manualScore: { type: Number, default: 0 },
    totalScore: { type: Number, default: 0 },
    status: { type: String, enum: ['in_progress', 'submitted', 'evaluated'], default: 'in_progress' },
  },
  { timestamps: true }
);
examAttemptSchema.index({ examId: 1, studentId: 1 }, { unique: true });

export const ExamAttempt = mongoose.model('ExamAttempt', examAttemptSchema);
