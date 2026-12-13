import mongoose from 'mongoose';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { toCSV } from '@edunexus/shared';
import { ROLES } from '@edunexus/constants';
import { Student } from '../models/Student.model.js';
import { Staff } from '../models/Staff.model.js';
import { Department } from '../models/Department.model.js';
import { Attendance } from '../models/Attendance.model.js';
import { Result } from '../models/Result.model.js';
import { Payment } from '../models/Payment.model.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

function getCollegeAndDeptMatch(user) {
  const match = {};
  if (user.roleKey !== ROLES.SUPER_ADMIN && user.collegeId) {
    match.collegeId = new mongoose.Types.ObjectId(user.collegeId);
  }
  if (user.roleKey === ROLES.HOD && user.departmentId) {
    match.departmentId = new mongoose.Types.ObjectId(user.departmentId);
  }
  return match;
}

export const getReportsOverviewController = asyncHandler(async (req, res) => {
  const match = getCollegeAndDeptMatch(req.user);

  const [
    departmentStats,
    attendanceByDept,
    academicPerformance,
    feeCollectionMonthly,
    staffByDept,
  ] = await Promise.all([
    Student.aggregate([
      { $match: { ...match, status: 'active' } },
      { $group: { _id: '$departmentId', studentCount: { $sum: 1 } } },
      {
        $lookup: {
          from: 'departments',
          localField: '_id',
          foreignField: '_id',
          as: 'dept',
        },
      },
      { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
    ]),
    Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$departmentId',
          total: { $sum: 1 },
          present: {
            $sum: { $cond: [{ $in: ['$status', ['present', 'on_duty']] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: 'departments',
          localField: '_id',
          foreignField: '_id',
          as: 'dept',
        },
      },
      { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
    ]),
    Result.aggregate([
      { $match: { ...match, isPublished: true } },
      {
        $group: {
          _id: '$departmentId',
          avgSgpa: { $avg: '$sgpa' },
          passCount: { $sum: { $cond: [{ $eq: ['$resultStatus', 'pass'] }, 1, 0] } },
          totalResults: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'departments',
          localField: '_id',
          foreignField: '_id',
          as: 'dept',
        },
      },
      { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
    ]),
    Payment.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $month: '$paidAt' },
          collected: { $sum: '$amountPaid' },
          transactions: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Staff.aggregate([
      { $match: match },
      { $group: { _id: '$departmentId', staffCount: { $sum: 1 } } },
    ]),
  ]);

  const staffCountMap = new Map(staffByDept.map((s) => [String(s._id), s.staffCount]));

  sendResponse(res, {
    message: 'Enterprise reports generated',
    data: {
      departmentReport: departmentStats
        .map((d) => ({
          departmentId: d._id,
          departmentName: d.dept?.name || 'Department',
          departmentCode: d.dept?.code || '',
          students: d.studentCount,
          staff: staffCountMap.get(String(d._id)) || 0,
        }))
        .sort((a, b) => a.departmentCode.localeCompare(b.departmentCode)),
      attendanceReport: attendanceByDept
        .map((a) => ({
          departmentName: a.dept?.name || 'Department',
          departmentCode: a.dept?.code || a.dept?.name || 'Dept',
          totalClasses: a.total,
          presentCount: a.present,
          percentage: a.total > 0 ? Number(((a.present / a.total) * 100).toFixed(1)) : 0,
        }))
        .sort((a, b) => a.departmentCode.localeCompare(b.departmentCode)),
      academicReport: academicPerformance
        .map((r) => ({
          departmentName: r.dept?.name || 'Department',
          departmentCode: r.dept?.code || r.dept?.name || 'Dept',
          averageSgpa: Number((r.avgSgpa || 0).toFixed(2)),
          passRate: r.totalResults > 0 ? Number(((r.passCount / r.totalResults) * 100).toFixed(1)) : 0,
          totalEvaluated: r.totalResults,
        }))
        .sort((a, b) => a.departmentCode.localeCompare(b.departmentCode)),
      feeReport: feeCollectionMonthly.map((f) => ({
        month: f._id,
        collected: f.collected,
        transactions: f.transactions,
      })),
    },
  });
});

export const exportReportController = asyncHandler(async (req, res) => {
  const { type = 'students', format = 'csv' } = req.query;
  const match = getCollegeAndDeptMatch(req.user);

  let rows = [];
  let columns = [];
  let title = 'EduNexus Report';

  if (type === 'students') {
    title = 'Student Directory Report';
    const data = await Student.find(match)
      .populate('departmentId', 'name code')
      .populate('courseId', 'name code')
      .lean();
    columns = [
      { key: 'admissionNumber', label: 'Admission ID' },
      { key: 'name', label: 'Student Name' },
      { key: 'email', label: 'Email' },
      { key: 'department', label: 'Department' },
      { key: 'course', label: 'Course' },
      { key: 'semesterNumber', label: 'Semester' },
      { key: 'status', label: 'Status' },
    ];
    rows = data.map((s) => ({
      admissionNumber: s.admissionNumber,
      name: s.name,
      email: s.email,
      department: s.departmentId?.name || '-',
      course: s.courseId?.code || '-',
      semesterNumber: s.semesterNumber,
      status: s.status,
    }));
  } else if (type === 'fees') {
    title = 'Fee Collection Report';
    const data = await Payment.find(match).populate('studentId', 'name admissionNumber').lean();
    columns = [
      { key: 'receiptNumber', label: 'Receipt No' },
      { key: 'studentName', label: 'Student' },
      { key: 'admissionNumber', label: 'Admission ID' },
      { key: 'amountPaid', label: 'Amount Paid' },
      { key: 'paymentMethod', label: 'Method' },
      { key: 'status', label: 'Status' },
    ];
    rows = data.map((p) => ({
      receiptNumber: p.receiptNumber,
      studentName: p.studentId?.name || '-',
      admissionNumber: p.studentId?.admissionNumber || '-',
      amountPaid: p.amountPaid,
      paymentMethod: p.paymentMethod,
      status: p.status,
    }));
  } else if (type === 'results') {
    title = 'Academic Results Report';
    const data = await Result.find({ ...match, isPublished: true })
      .populate('studentId', 'name admissionNumber')
      .populate('examinationId', 'name code')
      .lean();
    columns = [
      { key: 'admissionNumber', label: 'Admission ID' },
      { key: 'studentName', label: 'Student' },
      { key: 'exam', label: 'Examination' },
      { key: 'sgpa', label: 'SGPA' },
      { key: 'cgpa', label: 'CGPA' },
      { key: 'resultStatus', label: 'Result' },
    ];
    rows = data.map((r) => ({
      admissionNumber: r.studentId?.admissionNumber || '-',
      studentName: r.studentId?.name || '-',
      exam: r.examinationId?.name || '-',
      sgpa: r.sgpa,
      cgpa: r.cgpa,
      resultStatus: r.resultStatus,
    }));
  } else {
    title = 'Attendance Report';
    const data = await Attendance.find(match)
      .populate('studentId', 'name admissionNumber')
      .populate('subjectId', 'code name')
      .limit(500)
      .lean();
    columns = [
      { key: 'dateKey', label: 'Date' },
      { key: 'admissionNumber', label: 'Admission ID' },
      { key: 'studentName', label: 'Student' },
      { key: 'subject', label: 'Subject' },
      { key: 'status', label: 'Status' },
    ];
    rows = data.map((a) => ({
      dateKey: a.dateKey,
      admissionNumber: a.studentId?.admissionNumber || '-',
      studentName: a.studentId?.name || '-',
      subject: a.subjectId?.code || '-',
      status: a.status,
    }));
  }

  if (format === 'excel') {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(title);
    sheet.columns = columns.map((c) => ({ header: c.label, key: c.key, width: 22 }));
    rows.forEach((r) => sheet.addRow(r));
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="edunexus_${type}_report.xlsx"`);
    await workbook.xlsx.write(res);
    return res.end();
  }

  if (format === 'pdf') {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="edunexus_${type}_report.pdf"`);
    doc.pipe(res);

    doc.fontSize(18).fillColor('#635BFF').text('EduNexus ERP', { align: 'left' });
    doc.fontSize(13).fillColor('#111827').text(title);
    doc.fontSize(9).fillColor('#6B7280').text(`Generated on: ${new Date().toLocaleString()}`);
    doc.moveDown();

    doc.fontSize(9).fillColor('#111827');
    rows.slice(0, 80).forEach((row, idx) => {
      const line = columns.map((c) => `${c.label}: ${row[c.key]}`).join(' | ');
      doc.text(`${idx + 1}. ${line}`);
    });
    doc.end();
    return;
  }

  const csv = toCSV(rows, columns);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="edunexus_${type}_report.csv"`);
  return res.send(csv);
});
