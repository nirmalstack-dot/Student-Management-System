import mongoose from 'mongoose';
import { STUDENT_STATUS } from '@edunexus/constants';

const studentSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    admissionNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    rollNumber: { type: String, default: '', trim: true, index: true },
    registrationNumber: { type: String, default: '', trim: true, index: true },
    firstName: { type: String, default: '', trim: true },
    lastName: { type: String, default: '', trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true },
    gender: { type: String, enum: ['male', 'female', 'other'], required: true },
    dateOfBirth: { type: Date, required: true },
    bloodGroup: { type: String, default: '' },
    emergencyContact: { type: String, default: '' },
    documentVerified: { type: Boolean, default: true },
    avatarUrl: { type: String, default: '' },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
      index: true,
    },
    semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', default: null },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null, index: true },
    semesterNumber: { type: Number, default: 1, min: 1, max: 16 },
    admissionDate: { type: Date, default: Date.now },
    guardian: {
      name: { type: String, required: true },
      relation: { type: String, required: true },
      phone: { type: String, required: true },
      email: { type: String, default: '' },
      occupation: { type: String, default: '' },
    },
    address: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, default: 'India' },
    },
    status: {
      type: String,
      enum: Object.values(STUDENT_STATUS),
      default: STUDENT_STATUS.ACTIVE,
      index: true,
    },
    transferDetails: {
      reason: { type: String, default: '' },
      destinationInstitution: { type: String, default: '' },
      transferredAt: { type: Date, default: null },
    },
    graduationYear: { type: Number, default: null },
  },
  { timestamps: true }
);

studentSchema.index({ name: 'text', admissionNumber: 'text', rollNumber: 'text', email: 'text' });

export const Student = mongoose.model('Student', studentSchema);
