import mongoose from 'mongoose';
import { ADMISSION_STAGES } from '@edunexus/constants';

const admissionApplicationSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    applicationNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    applicantName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    gender: { type: String, enum: ['male', 'female', 'other'], default: 'male' },
    dateOfBirth: { type: Date, required: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    academicYearId: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicYear', required: true },
    leadSource: {
      type: String,
      enum: ['website', 'walk_in', 'referral', 'counselor', 'campaign'],
      default: 'website',
      index: true,
    },
    stage: {
      type: String,
      enum: Object.values(ADMISSION_STAGES),
      default: ADMISSION_STAGES.APPLIED,
      index: true,
    },
    previousInstitution: { type: String, default: '' },
    qualifyingPercentage: { type: Number, required: true, min: 0, max: 100 },
    entranceScore: { type: Number, default: 0, min: 0, max: 100 },
    meritScore: { type: Number, default: 0, index: true },
    documentVerified: { type: Boolean, default: false },
    verificationNotes: { type: String, default: '' },
    guardianName: { type: String, required: true },
    guardianPhone: { type: String, required: true },
    city: { type: String, default: 'Bengaluru' },
    state: { type: String, default: 'Karnataka' },
    notes: { type: String, default: '' },
    convertedStudentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

admissionApplicationSchema.index({ applicantName: 'text', applicationNumber: 'text', email: 'text' });

export const AdmissionApplication = mongoose.model('AdmissionApplication', admissionApplicationSchema);
