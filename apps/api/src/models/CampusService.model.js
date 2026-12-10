import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    description: { type: String, default: '' },
    category: {
      type: String,
      enum: ['exam', 'academic', 'cultural', 'placement', 'meeting', 'holiday', 'sports', 'workshop'],
      default: 'academic',
    },
    eventDate: { type: Date, required: true, index: true },
    endDate: { type: Date, default: null },
    startTime: { type: String, default: '09:00 AM' },
    endTime: { type: String, default: '12:00 PM' },
    venue: { type: String, default: 'Main Auditorium' },
    organizer: { type: String, default: 'Student Affairs Council' },
    registrationLimit: { type: Number, default: 200 },
    participantCount: { type: Number, default: 0 },
    status: { type: String, enum: ['upcoming', 'ongoing', 'completed', 'cancelled'], default: 'upcoming' },
    imageUrl: { type: String, default: '' },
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
    publisher: { type: String, default: 'EduTech Academic Press', trim: true },
    category: { type: String, default: 'Computer Science' },
    totalCopies: { type: Number, default: 5, min: 1 },
    availableCopies: { type: Number, default: 5, min: 0 },
    shelfLocation: { type: String, default: 'A-101' },
    qrCodeDataUrl: { type: String, default: '' },
  },
  { timestamps: true }
);
export const LibraryBook = mongoose.model('LibraryBook', libraryBookSchema);

const libraryReservationSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    bookId: { type: mongoose.Schema.Types.ObjectId, ref: 'LibraryBook', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    status: { type: String, enum: ['active', 'fulfilled', 'cancelled'], default: 'active' },
  },
  { timestamps: true }
);
export const LibraryReservation = mongoose.model('LibraryReservation', libraryReservationSchema);

const digitalResourceSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    title: { type: String, required: true },
    author: { type: String, default: 'Faculty Press' },
    category: { type: String, default: 'E-Book' },
    resourceUrl: { type: String, required: true },
    format: { type: String, enum: ['PDF', 'EPUB', 'Video', 'Dataset'], default: 'PDF' },
  },
  { timestamps: true }
);
export const DigitalResource = mongoose.model('DigitalResource', digitalResourceSchema);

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
    beds: [
      {
        bedCode: { type: String, required: true },
        occupantId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
        status: { type: String, enum: ['available', 'occupied'], default: 'available' },
      },
    ],
    monthlyFee: { type: Number, default: 6500 },
    status: { type: String, enum: ['available', 'full', 'maintenance'], default: 'available' },
  },
  { timestamps: true }
);
export const HostelRoom = mongoose.model('HostelRoom', hostelRoomSchema);

const hostelOutpassSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    reason: { type: String, required: true },
    destination: { type: String, required: true },
    outDate: { type: Date, required: true },
    returnDate: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'returned'], default: 'pending' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
export const HostelOutpass = mongoose.model('HostelOutpass', hostelOutpassSchema);

const hostelVisitorSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    hostelName: { type: String, required: true },
    visitorName: { type: String, required: true },
    phone: { type: String, required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    purpose: { type: String, required: true },
    checkInAt: { type: Date, default: Date.now },
    checkOutAt: { type: Date, default: null },
  },
  { timestamps: true }
);
export const HostelVisitor = mongoose.model('HostelVisitor', hostelVisitorSchema);

const messMenuSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    dayOfWeek: { type: String, required: true },
    breakfast: { type: String, required: true },
    lunch: { type: String, required: true },
    dinner: { type: String, required: true },
    monthlyMessFee: { type: Number, default: 3500 },
  },
  { timestamps: true }
);
export const MessMenu = mongoose.model('MessMenu', messMenuSchema);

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
    gpsTelemetry: {
      latitude: { type: Number, default: 12.9716 },
      longitude: { type: Number, default: 77.5946 },
      speedKmph: { type: Number, default: 32 },
      currentStop: { type: String, default: 'En Route' },
      status: { type: String, enum: ['active', 'idle', 'maintenance'], default: 'active' },
      lastPingAt: { type: Date, default: Date.now },
    },
    maintenanceLogs: [
      {
        date: { type: Date, default: Date.now },
        description: { type: String, required: true },
        cost: { type: Number, default: 0 },
        nextServiceDate: { type: Date, default: null },
      },
    ],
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
      enum: ['bonafide', 'transfer', 'conduct', 'study', 'no_due', 'character', 'provisional', 'fee_clearance'],
      required: true,
    },
    purpose: { type: String, required: true },
    certificateNumber: { type: String, default: '', index: true },
    qrVerificationToken: { type: String, default: '' },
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
