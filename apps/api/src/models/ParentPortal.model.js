import mongoose from 'mongoose';

const linkedStudentSubSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    relationship: { type: String, enum: ['Father', 'Mother', 'Guardian'], default: 'Father' },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'revoked'],
      default: 'pending',
    },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
  },
  { _id: false }
);

const parentProfileSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '' },
    linkedStudents: { type: [linkedStudentSubSchema], default: [] },
  },
  { timestamps: true }
);

export const ParentProfile = mongoose.model('ParentProfile', parentProfileSchema);

const parentMeetingSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    parentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    scheduledAt: { type: Date, required: true },
    topic: { type: String, required: true, trim: true },
    mode: { type: String, enum: ['in_person', 'video'], default: 'in_person' },
    status: {
      type: String,
      enum: ['requested', 'confirmed', 'completed', 'cancelled'],
      default: 'requested',
      index: true,
    },
    notes: { type: String, default: '' },
    teacherNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const ParentMeeting = mongoose.model('ParentMeeting', parentMeetingSchema);

const parentMessageSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    parentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    senderUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, required: true },
    message: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const ParentMessage = mongoose.model('ParentMessage', parentMessageSchema);
