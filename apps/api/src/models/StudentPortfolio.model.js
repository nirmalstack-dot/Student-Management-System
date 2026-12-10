import mongoose from 'mongoose';

const studentPortfolioSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    headline: { type: String, default: '' },
    bio: { type: String, default: '' },
    skills: { type: [String], default: [] },
    githubUrl: { type: String, default: '' },
    linkedinUrl: { type: String, default: '' },
    portfolioUrl: { type: String, default: '' },
    projects: [
      {
        title: { type: String, required: true },
        description: { type: String, default: '' },
        techStack: { type: String, default: '' },
        repoUrl: { type: String, default: '' },
      },
    ],
    internships: [
      {
        company: { type: String, required: true },
        role: { type: String, required: true },
        duration: { type: String, default: '' },
        description: { type: String, default: '' },
      },
    ],
    certifications: [
      {
        title: { type: String, required: true },
        issuer: { type: String, default: '' },
        issuedDate: { type: String, default: '' },
        credentialId: { type: String, default: '' },
      },
    ],
    achievements: { type: [String], default: [] },
    workshops: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const StudentPortfolio = mongoose.model('StudentPortfolio', studentPortfolioSchema);
