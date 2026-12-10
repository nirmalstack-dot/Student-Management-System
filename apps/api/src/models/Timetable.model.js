import mongoose from 'mongoose';
import { DAYS_OF_WEEK } from '@edunexus/constants';

const timetableSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    semesterNumber: { type: Number, required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    dayOfWeek: { type: String, enum: DAYS_OF_WEEK, required: true },
    periodNumber: { type: Number, required: true, min: 1, max: 12 },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    room: { type: String, required: true, trim: true, uppercase: true },
  },
  { timestamps: true }
);

timetableSchema.index(
  { academicYearId: 1, sectionId: 1, dayOfWeek: 1, periodNumber: 1 },
  { unique: true }
);
timetableSchema.index(
  { academicYearId: 1, staffId: 1, dayOfWeek: 1, periodNumber: 1 },
  { unique: true }
);
timetableSchema.index(
  { collegeId: 1, academicYearId: 1, room: 1, dayOfWeek: 1, periodNumber: 1 },
  { unique: true }
);

export const Timetable = mongoose.model('Timetable', timetableSchema);
