import mongoose from 'mongoose';

const resultSubjectSubSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    subjectCode: { type: String, required: true },
    subjectName: { type: String, required: true },
    credits: { type: Number, required: true },
    internalMarks: { type: Number, default: 0 },
    externalMarks: { type: Number, default: 0 },
    totalMarks: { type: Number, default: 0 },
    maxMarks: { type: Number, default: 100 },
    grade: { type: String, required: true },
    gradePoints: { type: Number, required: true },
    passed: { type: Boolean, required: true },
  },
  { _id: false }
);

const resultSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    examinationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Examination',
      required: true,
      index: true,
    },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    semesterNumber: { type: Number, required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    subjects: { type: [resultSubjectSubSchema], default: [] },
    totalCredits: { type: Number, default: 0 },
    sgpa: { type: Number, default: 0 },
    cgpa: { type: Number, default: 0 },
    resultStatus: { type: String, enum: ['pass', 'fail'], required: true },
    isPublished: { type: Boolean, default: false, index: true },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

resultSchema.index({ examinationId: 1, studentId: 1 }, { unique: true });

export const Result = mongoose.model('Result', resultSchema);
