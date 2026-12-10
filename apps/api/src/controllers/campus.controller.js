import { ROLES } from '@edunexus/constants';
import {
  CampusEvent,
  CertificateRequest,
  HostelRoom,
  LibraryBook,
  LibraryIssue,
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
  const [books, issues] = await Promise.all([
    LibraryBook.find(collegeScope(req)).sort({ title: 1 }).lean(),
    LibraryIssue.find({
      ...collegeScope(req),
      ...(req.user.roleKey === ROLES.STUDENT ? { borrowerId: req.user._id } : {}),
    })
      .populate('bookId', 'title isbn')
      .sort({ issuedAt: -1 })
      .lean(),
  ]);
  sendResponse(res, { message: 'Library catalog fetched', data: { books, issues } });
});

export const createLibraryBookController = asyncHandler(async (req, res) => {
  const book = await LibraryBook.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
    availableCopies: req.body.totalCopies || 5,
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
    borrowerId: req.body.borrowerId,
    borrowerName: req.body.borrowerName,
    dueDate: req.body.dueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
  });
  sendResponse(res, { statusCode: 201, message: 'Book issued', data: issue });
});

export const returnLibraryBookController = asyncHandler(async (req, res) => {
  const issue = await LibraryIssue.findById(req.params.id);
  if (!issue || issue.status === 'returned') {
    throw new AppError('Active issue record not found', 404, 'NOT_FOUND');
  }
  issue.status = 'returned';
  issue.returnedAt = new Date();
  await issue.save();
  await LibraryBook.findByIdAndUpdate(issue.bookId, { $inc: { availableCopies: 1 } });
  sendResponse(res, { message: 'Book returned', data: issue });
});

// ================= HOSTEL =================
export const listHostelRoomsController = asyncHandler(async (req, res) => {
  const filter = collegeScope(req);
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id) {
    filter.occupantIds = req.user.studentProfile._id;
  }
  const rooms = await HostelRoom.find(filter)
    .populate('occupantIds', 'name admissionNumber')
    .sort({ hostelName: 1, roomNumber: 1 })
    .lean();
  sendResponse(res, { message: 'Hostel rooms fetched', data: rooms });
});

export const createHostelRoomController = asyncHandler(async (req, res) => {
  const room = await HostelRoom.create({
    ...req.body,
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
  }
  if (room.occupantIds.length >= room.capacity) room.status = 'full';
  await room.save();
  sendResponse(res, { message: 'Student allocated to hostel room', data: room });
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
    cert.certificateNumber = `CERT-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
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
