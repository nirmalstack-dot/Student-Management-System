import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    category: {
      type: String,
      enum: ['exam', 'academic', 'cultural', 'placement', 'meeting', 'holiday'],
      default: 'academic',
    },
    eventDate: { type: Date, required: true, index: true },
    startTime: { type: String, default: '09:00 AM' },
    endTime: { type: String, default: '12:00 PM' },
    venue: { type: String, default: 'Main Auditorium' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const CampusEvent = mongoose.model('CampusEvent', eventSchema);

const libraryBookSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    isbn: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    author: { type: String, required: true, trim: true },
    category: { type: String, default: 'Computer Science' },
    totalCopies: { type: Number, default: 5, min: 1 },
    availableCopies: { type: Number, default: 5, min: 0 },
    shelfLocation: { type: String, default: 'A-101' },
  },
  { timestamps: true }
);
export const LibraryBook = mongoose.model('LibraryBook', libraryBookSchema);

const libraryIssueSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    bookId: { type: mongoose.Schema.Types.ObjectId, ref: 'LibraryBook', required: true },
    borrowerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    borrowerName: { type: String, required: true },
    issuedAt: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    returnedAt: { type: Date, default: null },
    fineAmount: { type: Number, default: 0 },
    status: { type: String, enum: ['issued', 'returned', 'overdue'], default: 'issued' },
  },
  { timestamps: true }
);
export const LibraryIssue = mongoose.model('LibraryIssue', libraryIssueSchema);

const hostelRoomSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    hostelName: { type: String, required: true },
    roomNumber: { type: String, required: true },
    roomType: { type: String, enum: ['single', 'double', 'triple', 'dorm'], default: 'double' },
    capacity: { type: Number, default: 2 },
    occupantIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    monthlyFee: { type: Number, default: 6500 },
    status: { type: String, enum: ['available', 'full', 'maintenance'], default: 'available' },
  },
  { timestamps: true }
);
export const HostelRoom = mongoose.model('HostelRoom', hostelRoomSchema);

const transportRouteSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    routeName: { type: String, required: true },
    routeCode: { type: String, required: true },
    vehicleNumber: { type: String, required: true },
    driverName: { type: String, required: true },
    driverPhone: { type: String, required: true },
    stops: { type: [String], default: [] },
    capacity: { type: Number, default: 45 },
    assignedStudentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    monthlyFee: { type: Number, default: 2500 },
  },
  { timestamps: true }
);
export const TransportRoute = mongoose.model('TransportRoute', transportRouteSchema);

const placementDriveSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    companyName: { type: String, required: true },
    roleTitle: { type: String, required: true },
    packageLpa: { type: Number, required: true },
    eligibilityCgpa: { type: Number, default: 6.5 },
    driveDate: { type: Date, required: true },
    location: { type: String, default: 'Campus / Hybrid' },
    applicantStudentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    selectedStudentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    status: { type: String, enum: ['upcoming', 'ongoing', 'completed'], default: 'upcoming' },
  },
  { timestamps: true }
);
export const PlacementDrive = mongoose.model('PlacementDrive', placementDriveSchema);

const certificateRequestSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    certificateType: {
      type: String,
      enum: ['bonafide', 'transfer', 'character', 'provisional', 'fee_clearance'],
      required: true,
    },
    purpose: { type: String, required: true },
    certificateNumber: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'approved', 'issued', 'rejected'],
      default: 'pending',
    },
    issuedAt: { type: Date, default: null },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
export const CertificateRequest = mongoose.model('CertificateRequest', certificateRequestSchema);
