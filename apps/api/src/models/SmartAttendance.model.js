import mongoose from 'mongoose';

const qrSessionSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', default: null },
    periodNumber: { type: Number, default: 1 },
    token: { type: String, required: true, unique: true },
    qrDataUrl: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    lateAfterAt: { type: Date, required: true },
    markedStudentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);
export const QrAttendanceSession = mongoose.model('QrAttendanceSession', qrSessionSchema);

const biometricImportSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    deviceId: { type: String, required: true },
    deviceName: { type: String, default: 'Main Gate Biometric Terminal' },
    admissionNumber: { type: String, required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
    punchTime: { type: Date, required: true },
    status: { type: String, enum: ['present', 'late', 'unmatched'], default: 'present' },
    importedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const BiometricLog = mongoose.model('BiometricLog', biometricImportSchema);

const attendanceCorrectionSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    attendanceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Attendance', default: null },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    dateKey: { type: String, required: true },
    requestedStatus: { type: String, enum: ['present', 'on_duty', 'leave', 'late'], required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewComment: { type: String, default: '' },
  },
  { timestamps: true }
);
export const AttendanceCorrection = mongoose.model('AttendanceCorrection', attendanceCorrectionSchema);
