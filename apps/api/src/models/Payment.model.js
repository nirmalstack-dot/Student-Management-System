import mongoose from 'mongoose';
import { PAYMENT_METHODS, PAYMENT_STATUS } from '@edunexus/constants';

const paymentSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    feeStructureId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FeeStructure',
      required: true,
      index: true,
    },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
    },
    receiptNumber: { type: String, required: true, unique: true, uppercase: true },
    totalDue: { type: Number, required: true, min: 0 },
    concessionAmount: { type: Number, default: 0, min: 0 },
    scholarshipName: { type: String, default: '' },
    amountPaid: { type: Number, required: true, min: 0 },
    installmentNumber: { type: Number, default: 1 },
    paymentMethod: { type: String, enum: Object.values(PAYMENT_METHODS), required: true },
    transactionRef: { type: String, default: '' },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PAID,
      index: true,
    },
    paidAt: { type: Date, default: Date.now },
    remarks: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', paymentSchema);
