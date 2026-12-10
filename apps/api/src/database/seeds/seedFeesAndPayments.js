import { PAYMENT_METHODS, PAYMENT_STATUS } from '@edunexus/constants';
import { FeeStructure } from '../../models/FeeStructure.model.js';
import { Payment } from '../../models/Payment.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedFeesAndPayments(
  collegeId,
  academicYears,
  courseByDeptCode,
  semesterByDeptCode,
  studentsByDeptCode,
  adminUserId
) {
  const { ayCurrent } = academicYears;
  const feeStructuresByDeptCode = new Map();
  let paymentCount = 0;
  let receiptSeq = 1;

  for (let dIdx = 0; dIdx < DEPARTMENTS_CONFIG.length; dIdx++) {
    const cfg = DEPARTMENTS_CONFIG[dIdx];
    const course = courseByDeptCode.get(cfg.code);
    const semester = semesterByDeptCode.get(cfg.code);
    const semNumber = semester?.number || 3;
    const isMba = cfg.code === 'MBA';

    const components = [
      { title: 'Tuition Fee', amount: isMba ? 95000 : 70000 },
      { title: 'Laboratory Fee', amount: isMba ? 6000 : 12000 },
      { title: 'Library Fee', amount: 4000 },
      { title: 'Examination Fee', amount: 3500 },
      { title: 'Transport / Campus Shuttle Fee', amount: 5000, isOptional: true },
      { title: 'Hostel Facility Fee', amount: 8500, isOptional: true },
    ];
    const totalAmount = components.reduce((s, c) => s + c.amount, 0);

    const structure = await FeeStructure.findOneAndUpdate(
      { academicYearId: ayCurrent._id, courseId: course._id, semesterNumber: semNumber },
      {
        $setOnInsert: {
          collegeId,
          academicYearId: ayCurrent._id,
          courseId: course._id,
          semesterNumber: semNumber,
          name: `${cfg.code} Semester ${semNumber} Comprehensive Fee Plan`,
          components,
          totalAmount,
          dueDate: new Date(Date.now() + (dIdx % 2 === 0 ? 25 : -10) * 24 * 60 * 60 * 1000),
          lateFeePerDay: 50,
          allowInstallments: true,
          status: 'active',
        },
      },
      { upsert: true, new: true }
    );
    feeStructuresByDeptCode.set(cfg.code, structure);

    const students = studentsByDeptCode.get(cfg.code) || [];
    for (let stIdx = 0; stIdx < students.length; stIdx++) {
      const st = students[stIdx];
      const existingPayments = await Payment.countDocuments({
        studentId: st._id,
        feeStructureId: structure._id,
      });
      if (existingPayments > 0) continue;

      // Distribution per 15 students:
      // 0..7: Fully Paid (some with merit scholarship concession!)
      // 8..10: Partially Paid (installment 1)
      // 11..12: Pending (no payment yet, within due date)
      // 13..14: Overdue (small partial or overdue status)
      if (stIdx <= 7) {
        const hasScholarship = stIdx < 3;
        const concessionAmount = hasScholarship ? 15000 : 0;
        const amountPaid = totalAmount - concessionAmount;
        const rcp = `RCP2026${String(receiptSeq++).padStart(5, '0')}`;

        await Payment.create({
          collegeId,
          departmentId: st.departmentId,
          studentId: st._id,
          feeStructureId: structure._id,
          academicYearId: ayCurrent._id,
          receiptNumber: rcp,
          totalDue: totalAmount,
          concessionAmount,
          scholarshipName: hasScholarship ? 'Merit Excellence Tuition Grant' : '',
          amountPaid,
          installmentNumber: 1,
          paymentMethod: [PAYMENT_METHODS.UPI, PAYMENT_METHODS.BANK_TRANSFER, PAYMENT_METHODS.CARD][stIdx % 3],
          transactionRef: `SIM-TXN-${rcp}`,
          status: PAYMENT_STATUS.PAID,
          paidAt: new Date(Date.now() - (stIdx + 5) * 24 * 60 * 60 * 1000),
          remarks: 'Simulated full semester fee settlement',
          recordedBy: adminUserId,
        });
        paymentCount++;
      } else if (stIdx <= 10) {
        const amountPaid = Math.round(totalAmount * 0.5);
        const rcp = `RCP2026${String(receiptSeq++).padStart(5, '0')}`;

        await Payment.create({
          collegeId,
          departmentId: st.departmentId,
          studentId: st._id,
          feeStructureId: structure._id,
          academicYearId: ayCurrent._id,
          receiptNumber: rcp,
          totalDue: totalAmount,
          concessionAmount: 0,
          amountPaid,
          installmentNumber: 1,
          paymentMethod: PAYMENT_METHODS.UPI,
          transactionRef: `SIM-TXN-${rcp}`,
          status: PAYMENT_STATUS.PARTIAL,
          paidAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
          remarks: 'Simulated Installment 1 of 2',
          recordedBy: adminUserId,
        });
        paymentCount++;
      } else if (stIdx >= 13) {
        const rcp = `RCP2026${String(receiptSeq++).padStart(5, '0')}`;
        await Payment.create({
          collegeId,
          departmentId: st.departmentId,
          studentId: st._id,
          feeStructureId: structure._id,
          academicYearId: ayCurrent._id,
          receiptNumber: rcp,
          totalDue: totalAmount,
          concessionAmount: 0,
          amountPaid: 5000,
          installmentNumber: 1,
          paymentMethod: PAYMENT_METHODS.ONLINE,
          transactionRef: `SIM-TXN-${rcp}`,
          status: PAYMENT_STATUS.OVERDUE,
          paidAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
          remarks: 'Booking deposit paid; remaining balance overdue',
          recordedBy: adminUserId,
        });
        paymentCount++;
      }
      // stIdx 11..12 intentionally have 0 payments -> appear as Pending in Dues Ledger!
    }
  }

  return { structuresCount: feeStructuresByDeptCode.size, paymentsCount: paymentCount };
}
