import mongoose from 'mongoose';

const labSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    name: { type: String, required: true },
    roomNumber: { type: String, required: true },
    capacity: { type: Number, default: 40 },
    equipmentSummary: { type: String, default: '' },
    status: { type: String, enum: ['available', 'booked', 'maintenance'], default: 'available' },
  },
  { timestamps: true }
);
export const LabFacility = mongoose.model('LabFacility', labSchema);

const inventorySchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    itemName: { type: String, required: true },
    sku: { type: String, required: true },
    category: { type: String, default: 'IT Hardware' },
    quantity: { type: Number, default: 1 },
    unitCost: { type: Number, default: 0 },
    condition: { type: String, enum: ['good', 'repair_needed', 'retired'], default: 'good' },
  },
  { timestamps: true }
);
export const InventoryItem = mongoose.model('InventoryItem', inventorySchema);

const visitorSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    visitorName: { type: String, required: true },
    phone: { type: String, required: true },
    hostName: { type: String, required: true },
    purpose: { type: String, required: true },
    badgeNumber: { type: String, default: '' },
    checkInAt: { type: Date, default: Date.now },
    checkOutAt: { type: Date, default: null },
  },
  { timestamps: true }
);
export const CampusVisitor = mongoose.model('CampusVisitor', visitorSchema);

const clubSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    name: { type: String, required: true },
    category: { type: String, default: 'Technical' },
    coordinatorName: { type: String, default: '' },
    memberUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    description: { type: String, default: '' },
  },
  { timestamps: true }
);
export const StudentClub = mongoose.model('StudentClub', clubSchema);

const feedbackSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    targetType: { type: String, enum: ['course', 'faculty', 'facility', 'event'], default: 'course' },
    targetName: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comments: { type: String, default: '' },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const CampusFeedback = mongoose.model('CampusFeedback', feedbackSchema);

const researchSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    title: { type: String, required: true },
    principalInvestigator: { type: String, required: true },
    fundingAgency: { type: String, default: 'Institutional Seed Grant' },
    grantAmount: { type: Number, default: 0 },
    status: { type: String, enum: ['proposed', 'ongoing', 'completed'], default: 'ongoing' },
  },
  { timestamps: true }
);
export const ResearchProject = mongoose.model('ResearchProject', researchSchema);

const scholarshipSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    name: { type: String, required: true },
    amount: { type: Number, required: true },
    criteria: { type: String, default: 'Merit & Need Based' },
    applicantStudentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    awardedStudentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
  },
  { timestamps: true }
);
export const ScholarshipProgram = mongoose.model('ScholarshipProgram', scholarshipSchema);

const expenseSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    title: { type: String, required: true },
    category: { type: String, default: 'Infrastructure' },
    amount: { type: Number, required: true },
    vendor: { type: String, default: '' },
    expenseDate: { type: Date, default: Date.now },
    status: { type: String, enum: ['pending', 'approved', 'paid'], default: 'pending' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const CollegeExpense = mongoose.model('CollegeExpense', expenseSchema);

const lostFoundSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    itemName: { type: String, required: true },
    reportType: { type: String, enum: ['lost', 'found'], required: true },
    location: { type: String, required: true },
    contactInfo: { type: String, required: true },
    status: { type: String, enum: ['open', 'claimed'], default: 'open' },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);
export const LostFoundItem = mongoose.model('LostFoundItem', lostFoundSchema);
