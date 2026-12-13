import { PAYMENT_STATUS, ROLES } from '@edunexus/constants';
import { FeeStructure } from '../models/FeeStructure.model.js';
import { Payment } from '../models/Payment.model.js';
import { Student } from '../models/Student.model.js';
import { Notification } from '../models/Communication.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';

export const listFeeStructuresController = asyncHandler(async (req, res) => {
  const { courseId = '', semesterNumber = '', search = '', sortBy = 'semesterNumber', sortOrder = 'asc' } = req.query;
  const filter = {};
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?.courseId) {
    filter.courseId = req.user.studentProfile.courseId;
  } else if (courseId) {
    filter.courseId = courseId;
  }
  if (semesterNumber) filter.semesterNumber = Number(semesterNumber);
  const regex = buildSearchRegex(search);
  if (regex) filter.name = regex;

  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['semesterNumber', 'totalAmount', 'dueDate', 'name', 'createdAt'],
    defaultSort: { semesterNumber: 1 },
  });

  const structures = await FeeStructure.find(filter)
    .populate('courseId', 'name code')
    .populate('academicYearId', 'name')
    .sort(sort)
    .lean();

  sendResponse(res, { message: 'Fee structures fetched', data: structures });
});

export const createFeeStructureController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  const totalAmount = (req.body.components || []).reduce((sum, c) => sum + Number(c.amount || 0), 0);

  const structure = await FeeStructure.create({
    ...req.body,
    collegeId,
    totalAmount,
  });

  await logAudit({
    req,
    action: 'create',
    module: 'fees',
    resourceType: 'FeeStructure',
    resourceId: structure._id,
    description: `Configured fee structure ${structure.name} (${totalAmount})`,
  });

  sendResponse(res, { statusCode: 201, message: 'Fee structure created', data: structure });
});

export const updateFeeStructureController = asyncHandler(async (req, res) => {
  const structure = await FeeStructure.findById(req.params.id);
  if (!structure) throw new AppError('Fee structure not found', 404, 'NOT_FOUND');
  assertResourceOwnership(req.user, structure);
  if (Array.isArray(req.body.components)) {
    req.body.totalAmount = req.body.components.reduce((sum, c) => sum + Number(c.amount || 0), 0);
  }
  Object.assign(structure, req.body);
  await structure.save();
  sendResponse(res, { message: 'Fee structure updated', data: structure });
});

export const deleteFeeStructureController = asyncHandler(async (req, res) => {
  const structure = await FeeStructure.findById(req.params.id);
  if (!structure) throw new AppError('Fee structure not found', 404, 'NOT_FOUND');
  assertResourceOwnership(req.user, structure);
  const paymentCount = await Payment.countDocuments({ feeStructureId: structure._id });
  if (paymentCount > 0) {
    structure.status = 'inactive';
    await structure.save();
    return sendResponse(res, { message: 'Fee structure archived (payments exist)', data: structure });
  }
  await structure.deleteOne();
  sendResponse(res, { message: 'Fee structure deleted' });
});

export const listPaymentsController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    studentId = '',
    status = '',
    paymentMethod = '',
    search = '',
    startDate = '',
    endDate = '',
    sortBy = 'paidAt',
    sortOrder = 'desc',
  } = req.query;
  const filter = buildScopeFilter(req.user, {
    staffField: null,
  });
  if (studentId && req.user.roleKey !== ROLES.STUDENT) filter.studentId = studentId;
  if (status) filter.status = status;
  if (paymentMethod) filter.paymentMethod = paymentMethod;

  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.paidAt = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    const matchedStudents = await Student.find({
      $or: [{ name: regex }, { admissionNumber: regex }, { rollNumber: regex }],
    })
      .select('_id')
      .lean();
    filter.$or = [
      { receiptNumber: regex },
      { transactionRef: regex },
      ...(matchedStudents.length ? [{ studentId: { $in: matchedStudents.map((s) => s._id) } }] : []),
    ];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['paidAt', 'amountPaid', 'receiptNumber', 'status', 'createdAt'],
    defaultSort: { paidAt: -1 },
  });

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('studentId', 'name admissionNumber rollNumber semesterNumber')
      .populate('feeStructureId', 'name totalAmount semesterNumber dueDate')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  // Also calculate student dues ledger for current scope
  const studentFilter =
    req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id
      ? { _id: req.user.studentProfile._id }
      : buildScopeFilter(req.user, {
          studentField: null,
          staffField: null,
          ownerField: null,
        });

  const students = await Student.find({ ...studentFilter, status: 'active' })
    .populate('courseId', 'name code')
    .limit(50)
    .lean();
  const structures = await FeeStructure.find(
    req.user.collegeId ? { collegeId: req.user.collegeId, status: 'active' } : { status: 'active' }
  ).lean();

  const duesLedger = [];
  for (const st of students) {
    const applicable = structures.filter(
      (f) =>
        String(f.courseId) === String(st.courseId?._id || st.courseId) &&
        f.semesterNumber === st.semesterNumber
    );
    for (const fsItem of applicable) {
      const stPayments = await Payment.find({
        studentId: st._id,
        feeStructureId: fsItem._id,
      }).lean();
      const paid = stPayments.reduce((s, p) => s + p.amountPaid + (p.concessionAmount || 0), 0);
      const pending = Math.max(0, fsItem.totalAmount - paid);
      duesLedger.push({
        studentId: st._id,
        studentName: st.name,
        admissionNumber: st.admissionNumber,
        courseName: st.courseId?.name || '',
        semesterNumber: st.semesterNumber,
        feeStructureId: fsItem._id,
        feeName: fsItem.name,
        totalAmount: fsItem.totalAmount,
        paidAmount: paid,
        pendingAmount: pending,
        dueDate: fsItem.dueDate,
        status: pending === 0 ? 'paid' : paid > 0 ? 'partial' : 'pending',
      });
    }
  }

  sendResponse(res, {
    message: 'Payments and dues ledger fetched',
    data: { payments, duesLedger },
    meta: toMeta(total),
  });
});

export const createPaymentController = asyncHandler(async (req, res) => {
  const { studentId, feeStructureId, amountPaid, concessionAmount = 0, scholarshipName = '', paymentMethod, transactionRef = '', installmentNumber = 1, remarks = '' } = req.body;

  if (
    req.user.roleKey === ROLES.STUDENT &&
    String(studentId) !== String(req.user.studentProfile?._id)
  ) {
    throw new AppError('Students can only pay their own fees', 403, 'OWNERSHIP_FORBIDDEN');
  }

  const [student, structure] = await Promise.all([
    Student.findById(studentId),
    FeeStructure.findById(feeStructureId),
  ]);
  if (!student || !structure) {
    throw new AppError('Student or Fee Structure not found', 404, 'NOT_FOUND');
  }
  assertResourceOwnership(req.user, student, { isStudentModel: true });

  const previousPayments = await Payment.find({ studentId, feeStructureId }).lean();
  const alreadySettled = previousPayments.reduce(
    (s, p) => s + p.amountPaid + (p.concessionAmount || 0),
    0
  );
  const remaining = Math.max(0, structure.totalAmount - alreadySettled);

  if (remaining === 0) {
    throw new AppError('Fees for this structure are already fully settled', 400, 'ALREADY_PAID');
  }

  const totalCount = await Payment.countDocuments({ collegeId: student.collegeId });
  const receiptNumber = `RCP${new Date().getFullYear()}${String(totalCount + 1).padStart(5, '0')}`;
  const settledNow = Number(amountPaid) + Number(concessionAmount);
  const nextPending = Math.max(0, remaining - settledNow);
  const status = nextPending === 0 ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.PARTIAL;

  const payment = await Payment.create({
    collegeId: student.collegeId,
    departmentId: student.departmentId,
    studentId: student._id,
    feeStructureId: structure._id,
    academicYearId: structure.academicYearId,
    receiptNumber,
    totalDue: remaining,
    concessionAmount,
    scholarshipName,
    amountPaid,
    installmentNumber,
    paymentMethod,
    transactionRef: transactionRef || `TXN-${Date.now()}`,
    status,
    remarks,
    recordedBy: req.user._id,
  });

  await Notification.create({
    collegeId: student.collegeId,
    userId: student.userId,
    title: `Fee Receipt ${receiptNumber}`,
    message: `Payment of INR ${amountPaid} received for ${structure.name}. Remaining due: INR ${nextPending}.`,
    category: 'fee',
    link: '/fees',
  });

  await logAudit({
    req,
    action: 'create',
    module: 'payments',
    resourceType: 'Payment',
    resourceId: payment._id,
    description: `Recorded fee payment ${receiptNumber} (${amountPaid}) for ${student.admissionNumber}`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: `Payment recorded (${receiptNumber})`,
    data: payment,
  });
});
