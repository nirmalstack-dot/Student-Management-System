import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';
import { ROLES } from '@edunexus/constants';
import {
  CampusEvent,
  CertificateRequest,
  DigitalResource,
  HostelOutpass,
  HostelRoom,
  HostelVisitor,
  LibraryBook,
  LibraryIssue,
  LibraryReservation,
  MessMenu,
  PlacementDrive,
  TransportRoute,
} from '../models/CampusService.model.js';
import { Student } from '../models/Student.model.js';
import { logAudit } from '../services/audit.service.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

const collegeScope = (req) =>
  req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId
    ? { collegeId: req.user.collegeId }
    : {};

// ================= EVENTS =================
export const listEventsController = asyncHandler(async (req, res) => {
  const events = await CampusEvent.find(collegeScope(req)).sort({ eventDate: 1 }).lean();
  sendResponse(res, { message: 'Events fetched', data: events });
});

export const createEventController = asyncHandler(async (req, res) => {
  const event = await CampusEvent.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
    createdBy: req.user._id,
  });
  sendResponse(res, { statusCode: 201, message: 'Event scheduled', data: event });
});

// ================= LIBRARY =================
export const listLibraryBooksController = asyncHandler(async (req, res) => {
  const scope = collegeScope(req);
  const [books, issues, reservations, digitalResources] = await Promise.all([
    LibraryBook.find(scope).sort({ title: 1 }).lean(),
    LibraryIssue.find({
      ...scope,
      ...(req.user.roleKey === ROLES.STUDENT ? { borrowerId: req.user._id } : {}),
    })
      .populate('bookId', 'title isbn')
      .sort({ issuedAt: -1 })
      .lean(),
    LibraryReservation.find({
      ...scope,
      ...(req.user.roleKey === ROLES.STUDENT ? { userId: req.user._id } : {}),
    })
      .populate('bookId', 'title isbn')
      .sort({ createdAt: -1 })
      .lean(),
    DigitalResource.find(scope).sort({ createdAt: -1 }).lean(),
  ]);

  const totalBooks = books.reduce((s, b) => s + (b.totalCopies || 0), 0);
  const availableCopies = books.reduce((s, b) => s + (b.availableCopies || 0), 0);
  const activeIssues = issues.filter((i) => i.status !== 'returned').length;
  const totalFines = issues.reduce((s, i) => s + (i.fineAmount || 0), 0);

  sendResponse(res, {
    message: 'Library catalog fetched',
    data: {
      books,
      issues,
      reservations,
      digitalResources,
      analytics: { totalBooks, availableCopies, activeIssues, totalFines },
    },
  });
});

export const createLibraryBookController = asyncHandler(async (req, res) => {
  const collegeId = req.body.collegeId || req.user.collegeId;
  const qrCodeDataUrl = await QRCode.toDataURL(
    JSON.stringify({ isbn: req.body.isbn, title: req.body.title })
  );
  const book = await LibraryBook.create({
    ...req.body,
    collegeId,
    availableCopies: req.body.totalCopies || 5,
    qrCodeDataUrl,
  });
  sendResponse(res, { statusCode: 201, message: 'Book added to catalog', data: book });
});

export const issueLibraryBookController = asyncHandler(async (req, res) => {
  const book = await LibraryBook.findById(req.body.bookId);
  if (!book || book.availableCopies < 1) {
    throw new AppError('Book unavailable for issue', 400, 'BOOK_UNAVAILABLE');
  }
  book.availableCopies -= 1;
  await book.save();

  const issue = await LibraryIssue.create({
    collegeId: book.collegeId,
    bookId: book._id,
    borrowerId: req.body.borrowerId || req.user._id,
    borrowerName: req.body.borrowerName || req.user.name,
    dueDate: req.body.dueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
  });
  sendResponse(res, { statusCode: 201, message: 'Book issued', data: issue });
});

export const returnLibraryBookController = asyncHandler(async (req, res) => {
  const issue = await LibraryIssue.findById(req.params.id);
  if (!issue || issue.status === 'returned') {
    throw new AppError('Active issue record not found', 404, 'NOT_FOUND');
  }
  const now = new Date();
  const overdueDays = Math.max(
    0,
    Math.floor((now.getTime() - new Date(issue.dueDate).getTime()) / (1000 * 60 * 60 * 24))
  );
  issue.fineAmount = overdueDays * 10;
  issue.status = 'returned';
  issue.returnedAt = now;
  await issue.save();
  await LibraryBook.findByIdAndUpdate(issue.bookId, { $inc: { availableCopies: 1 } });
  sendResponse(res, {
    message: overdueDays > 0 ? `Book returned (Late fine: INR ${issue.fineAmount})` : 'Book returned',
    data: issue,
  });
});

export const reserveLibraryBookController = asyncHandler(async (req, res) => {
  const book = await LibraryBook.findById(req.body.bookId);
  if (!book) throw new AppError('Book not found', 404, 'NOT_FOUND');

  const resDoc = await LibraryReservation.create({
    collegeId: book.collegeId,
    bookId: book._id,
    userId: req.user._id,
    userName: req.user.name,
  });
  sendResponse(res, { statusCode: 201, message: 'Book reserved', data: resDoc });
});

export const createDigitalResourceController = asyncHandler(async (req, res) => {
  const doc = await DigitalResource.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Digital resource added', data: doc });
});

// ================= HOSTEL =================
export const listHostelRoomsController = asyncHandler(async (req, res) => {
  const filter = collegeScope(req);
  const studentFilter = { ...filter };
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id) {
    filter.occupantIds = req.user.studentProfile._id;
    studentFilter.studentId = req.user.studentProfile._id;
  }

  const [rooms, outpasses, visitors, messMenu] = await Promise.all([
    HostelRoom.find(filter)
      .populate('occupantIds', 'name admissionNumber')
      .sort({ hostelName: 1, roomNumber: 1 })
      .lean(),
    HostelOutpass.find(studentFilter)
      .populate('studentId', 'name admissionNumber')
      .sort({ createdAt: -1 })
      .lean(),
    HostelVisitor.find(collegeScope(req))
      .populate('studentId', 'name admissionNumber')
      .sort({ checkInAt: -1 })
      .limit(30)
      .lean(),
    MessMenu.find(collegeScope(req)).lean(),
  ]);

  sendResponse(res, {
    message: 'Hostel data fetched',
    data: { rooms, outpasses, visitors, messMenu },
  });
});

export const createHostelRoomController = asyncHandler(async (req, res) => {
  const cap = Number(req.body.capacity || 2);
  const beds = Array.from({ length: cap }).map((_, i) => ({
    bedCode: `${req.body.roomNumber}-B${i + 1}`,
    occupantId: null,
    status: 'available',
  }));
  const room = await HostelRoom.create({
    ...req.body,
    beds,
    collegeId: req.body.collegeId || req.user.collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Hostel room created', data: room });
});

export const allocateHostelRoomController = asyncHandler(async (req, res) => {
  const room = await HostelRoom.findById(req.params.id);
  if (!room) throw new AppError('Room not found', 404, 'NOT_FOUND');
  if (room.occupantIds.length >= room.capacity) {
    throw new AppError('Room is already at full capacity', 400, 'ROOM_FULL');
  }
  if (!room.occupantIds.some((id) => String(id) === String(req.body.studentId))) {
    room.occupantIds.push(req.body.studentId);
    const freeBed = room.beds.find((b) => b.status === 'available');
    if (freeBed) {
      freeBed.occupantId = req.body.studentId;
      freeBed.status = 'occupied';
    }
  }
  if (room.occupantIds.length >= room.capacity) room.status = 'full';
  await room.save();
  sendResponse(res, { message: 'Student allocated to hostel room & bed', data: room });
});

export const createHostelOutpassController = asyncHandler(async (req, res) => {
  const studentId = req.user.studentProfile?._id || req.body.studentId;
  if (!studentId) throw new AppError('Student ID required', 400, 'STUDENT_REQUIRED');
  const outpass = await HostelOutpass.create({
    ...req.body,
    studentId,
    collegeId: req.user.collegeId || req.body.collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Outpass request submitted', data: outpass });
});

export const reviewHostelOutpassController = asyncHandler(async (req, res) => {
  const outpass = await HostelOutpass.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status, approvedBy: req.user._id },
    { new: true }
  );
  sendResponse(res, { message: `Outpass ${req.body.status}`, data: outpass });
});

export const createHostelVisitorController = asyncHandler(async (req, res) => {
  const visitor = await HostelVisitor.create({
    ...req.body,
    collegeId: req.user.collegeId || req.body.collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Visitor checked in', data: visitor });
});

export const upsertMessMenuController = asyncHandler(async (req, res) => {
  const collegeId = req.user.collegeId || req.body.collegeId;
  const menu = await MessMenu.findOneAndUpdate(
    { collegeId, dayOfWeek: req.body.dayOfWeek },
    { ...req.body, collegeId },
    { upsert: true, new: true }
  );
  sendResponse(res, { statusCode: 201, message: 'Mess menu updated', data: menu });
});

// ================= TRANSPORT =================
export const listTransportRoutesController = asyncHandler(async (req, res) => {
  const filter = collegeScope(req);
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id) {
    filter.assignedStudentIds = req.user.studentProfile._id;
  }
  const routes = await TransportRoute.find(filter)
    .populate('assignedStudentIds', 'name admissionNumber')
    .sort({ routeCode: 1 })
    .lean();
  sendResponse(res, { message: 'Transport routes fetched', data: routes });
});

export const createTransportRouteController = asyncHandler(async (req, res) => {
  const route = await TransportRoute.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Transport route added', data: route });
});

export const updateTransportGpsController = asyncHandler(async (req, res) => {
  const route = await TransportRoute.findByIdAndUpdate(
    req.params.id,
    {
      gpsTelemetry: {
        latitude: Number(req.body.latitude ?? 12.9716),
        longitude: Number(req.body.longitude ?? 77.5946),
        speedKmph: Number(req.body.speedKmph ?? 35),
        currentStop: req.body.currentStop || 'Campus Gate',
        status: req.body.status || 'active',
        lastPingAt: new Date(),
      },
    },
    { new: true }
  );
  sendResponse(res, { message: 'GPS telemetry updated', data: route });
});

export const assignTransportStudentController = asyncHandler(async (req, res) => {
  const route = await TransportRoute.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { assignedStudentIds: req.body.studentId } },
    { new: true }
  );
  sendResponse(res, { message: 'Student assigned to bus route', data: route });
});

export const addTransportMaintenanceController = asyncHandler(async (req, res) => {
  const route = await TransportRoute.findByIdAndUpdate(
    req.params.id,
    {
      $push: {
        maintenanceLogs: {
          description: req.body.description,
          cost: Number(req.body.cost || 0),
          nextServiceDate: req.body.nextServiceDate || null,
        },
      },
    },
    { new: true }
  );
  sendResponse(res, { statusCode: 201, message: 'Maintenance log recorded', data: route });
});

// ================= PLACEMENT =================
export const listPlacementsController = asyncHandler(async (req, res) => {
  const drives = await PlacementDrive.find(collegeScope(req))
    .populate('applicantStudentIds', 'name admissionNumber')
    .sort({ driveDate: 1 })
    .lean();
  sendResponse(res, { message: 'Placement drives fetched', data: drives });
});

export const createPlacementController = asyncHandler(async (req, res) => {
  const drive = await PlacementDrive.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Placement drive created', data: drive });
});

export const applyPlacementController = asyncHandler(async (req, res) => {
  const studentId = req.user.studentProfile?._id;
  if (!studentId) throw new AppError('Student profile required', 403, 'STUDENT_ONLY');
  const drive = await PlacementDrive.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { applicantStudentIds: studentId } },
    { new: true }
  );
  sendResponse(res, { message: 'Applied to placement drive', data: drive });
});

// ================= CERTIFICATES =================
export const listCertificatesController = asyncHandler(async (req, res) => {
  const filter = collegeScope(req);
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id) {
    filter.studentId = req.user.studentProfile._id;
  }
  const certs = await CertificateRequest.find(filter)
    .populate('studentId', 'name admissionNumber courseId departmentId')
    .sort({ createdAt: -1 })
    .lean();
  sendResponse(res, { message: 'Certificate requests fetched', data: certs });
});

export const createCertificateRequestController = asyncHandler(async (req, res) => {
  const studentId = req.user.studentProfile?._id || req.body.studentId;
  const student = await Student.findById(studentId);
  if (!student) throw new AppError('Student not found', 404, 'NOT_FOUND');

  const cert = await CertificateRequest.create({
    collegeId: student.collegeId,
    studentId: student._id,
    certificateType: req.body.certificateType,
    purpose: req.body.purpose,
  });
  sendResponse(res, { statusCode: 201, message: 'Certificate request submitted', data: cert });
});

export const issueCertificateController = asyncHandler(async (req, res) => {
  const cert = await CertificateRequest.findById(req.params.id);
  if (!cert) throw new AppError('Certificate request not found', 404, 'NOT_FOUND');

  cert.status = req.body.status || 'issued';
  if (cert.status === 'issued') {
    cert.certificateNumber = `CERT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    cert.qrVerificationToken = `VER-${cert.certificateNumber}`;
    cert.issuedAt = new Date();
    cert.issuedBy = req.user._id;
  }
  await cert.save();

  await logAudit({
    req,
    action: 'approve',
    module: 'certificates',
    resourceType: 'CertificateRequest',
    resourceId: cert._id,
    description: `Certificate ${cert.certificateType} marked ${cert.status}`,
  });

  sendResponse(res, { message: `Certificate ${cert.status}`, data: cert });
});

export const downloadCertificatePdfController = asyncHandler(async (req, res) => {
  const cert = await CertificateRequest.findById(req.params.id)
    .populate({
      path: 'studentId',
      populate: [
        { path: 'departmentId', select: 'name code' },
        { path: 'courseId', select: 'name code' },
      ],
    })
    .populate('collegeId', 'name code city state')
    .lean();

  if (!cert || cert.status !== 'issued') {
    throw new AppError('PDF available only for issued certificates', 400, 'CERT_NOT_ISSUED');
  }
  if (
    req.user.roleKey === ROLES.STUDENT &&
    String(cert.studentId?._id) !== String(req.user.studentProfile?._id)
  ) {
    throw new AppError('Forbidden', 403, 'OWNERSHIP_FORBIDDEN');
  }

  const qrBuffer = await QRCode.toBuffer(
    JSON.stringify({
      certificateNumber: cert.certificateNumber,
      student: cert.studentId?.admissionNumber,
      type: cert.certificateType,
    })
  );

  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${cert.certificateNumber}.pdf"`);
  doc.pipe(res);

  doc.fontSize(20).fillColor('#635BFF').text(cert.collegeId?.name || 'EduNexus Institute');
  doc.fontSize(10).fillColor('#6B7280').text(`${cert.collegeId?.city || ''}, ${cert.collegeId?.state || ''}`);
  doc.moveDown();
  doc.fontSize(16).fillColor('#111827').text(`${cert.certificateType.replace('_', ' ').toUpperCase()} CERTIFICATE`, { align: 'center' });
  doc.moveDown();
  doc.fontSize(11).text(`Certificate No: ${cert.certificateNumber}`);
  doc.text(`Issued Date: ${new Date(cert.issuedAt).toDateString()}`);
  doc.moveDown();
  doc.text(
    `This is to certify that ${cert.studentId?.name} (Admission ID: ${cert.studentId?.admissionNumber}) is a bona fide student of ${cert.studentId?.courseId?.name || 'our institution'} in the Department of ${cert.studentId?.departmentId?.name || 'Engineering'}.`
  );
  doc.moveDown();
  doc.text(`Purpose: ${cert.purpose}`);
  doc.moveDown(2);
  doc.image(qrBuffer, { width: 90 });
  doc.fontSize(9).fillColor('#6B7280').text('Scan QR to verify certificate authenticity.');
  doc.end();
});

export const verifyCertificateQrController = asyncHandler(async (req, res) => {
  const cert = await CertificateRequest.findOne({
    certificateNumber: req.params.certNumber,
    status: 'issued',
  })
    .populate('studentId', 'name admissionNumber')
    .populate('collegeId', 'name code')
    .lean();

  if (!cert) throw new AppError('Certificate not found or not valid', 404, 'INVALID_CERTIFICATE');
  sendResponse(res, { message: 'Certificate verified', data: cert });
});
