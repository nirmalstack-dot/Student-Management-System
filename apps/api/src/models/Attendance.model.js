import mongoose from 'mongoose';
import { ATTENDANCE_STATUS } from '@edunexus/constants';

const attendanceAuditSchema = new mongoose.Schema(
  {
    previousStatus: { type: String },
    newStatus: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    changedByName: { type: String, default: '' },
    reason: { type: String, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const attendanceSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      default: null,
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', default: null },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true, index: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', default: null, index: true },
    date: { type: Date, required: true, index: true },
    dateKey: { type: String, required: true, index: true },
    periodNumber: { type: Number, default: 1 },
    status: {
      type: String,
      enum: Object.values(ATTENDANCE_STATUS),
      required: true,
      index: true,
    },
    remarks: { type: String, default: '' },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved',
      index: true,
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    auditHistory: { type: [attendanceAuditSchema], default: [] },
  },
  { timestamps: true }
);

attendanceSchema.index(
  { studentId: 1, subjectId: 1, dateKey: 1, periodNumber: 1 },
  { unique: true }
);

export const Attendance = mongoose.model('Attendance', attendanceSchema);
