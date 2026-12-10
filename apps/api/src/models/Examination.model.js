import mongoose from 'mongoose';
import { EXAM_TYPES } from '@edunexus/constants';

const examScheduleSubSchema = new mongoose.Schema(
  {
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    examDate: { type: Date, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    room: { type: String, required: true },
    maxMarks: { type: Number, default: 100 },
    passingMarks: { type: Number, default: 40 },
  },
  { _id: true }
);

const examinationSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
      index: true,
    },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', default: null },
    semesterNumber: { type: Number, required: true, min: 1, max: 16 },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    type: { type: String, enum: Object.values(EXAM_TYPES), required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    schedules: { type: [examScheduleSubSchema], default: [] },
    status: {
      type: String,
      enum: ['scheduled', 'ongoing', 'completed', 'published'],
      default: 'scheduled',
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

examinationSchema.index({ collegeId: 1, code: 1 }, { unique: true });

export const Examination = mongoose.model('Examination', examinationSchema);
