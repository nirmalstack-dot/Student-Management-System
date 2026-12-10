import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    name: { type: String, required: true, trim: true },
    industry: { type: String, default: 'Technology' },
    website: { type: String, default: '' },
    hrName: { type: String, default: '' },
    hrEmail: { type: String, default: '' },
    hrPhone: { type: String, default: '' },
  },
  { timestamps: true }
);
export const PlacementCompany = mongoose.model('PlacementCompany', companySchema);

const jobPostingSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'PlacementCompany', default: null },
    companyName: { type: String, required: true },
    roleTitle: { type: String, required: true },
    packageLpa: { type: Number, required: true },
    eligibilityCgpa: { type: Number, default: 6.5 },
    maxBacklogs: { type: Number, default: 0 },
    driveDate: { type: Date, required: true },
    location: { type: String, default: 'Campus / Hybrid' },
    description: { type: String, default: '' },
    status: { type: String, enum: ['upcoming', 'open', 'closed'], default: 'open' },
  },
  { timestamps: true }
);
export const JobPosting = mongoose.model('JobPosting', jobPostingSchema);

const placementApplicationSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobPosting', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    resumeUrl: { type: String, default: '' },
    resumeName: { type: String, default: '' },
    interviewDate: { type: Date, default: null },
    interviewRound: { type: String, default: 'Screening' },
    status: {
      type: String,
      enum: ['applied', 'shortlisted', 'interview_scheduled', 'selected', 'rejected'],
      default: 'applied',
      index: true,
    },
    offerLetterNumber: { type: String, default: '' },
    remarks: { type: String, default: '' },
  },
  { timestamps: true }
);
placementApplicationSchema.index({ jobId: 1, studentId: 1 }, { unique: true });

export const PlacementApplication = mongoose.model('PlacementApplication', placementApplicationSchema);
