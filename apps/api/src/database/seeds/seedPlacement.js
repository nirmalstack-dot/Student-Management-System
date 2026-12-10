import {
  JobPosting,
  PlacementApplication,
  PlacementCompany,
} from '../../models/Placement.model.js';

const COMPANIES = [
  { name: 'NovaCloud Technologies', industry: 'Cloud & AI', role: 'Software Development Engineer', ctc: 24.5, minCgpa: 7.5 },
  { name: 'QuantumGrid Systems', industry: 'Enterprise SaaS', role: 'Full Stack Engineer', ctc: 18.0, minCgpa: 7.0 },
  { name: 'AeroChip Semiconductors', industry: 'VLSI & Embedded', role: 'ASIC Verification Engineer', ctc: 16.5, minCgpa: 7.2 },
  { name: 'VoltEdge Mobility', industry: 'EV & Power Systems', role: 'Embedded Power Engineer', ctc: 14.0, minCgpa: 6.8 },
  { name: 'ApexMech Robotics', industry: 'Industrial Automation', role: 'CAD/Robotics Engineer', ctc: 12.5, minCgpa: 6.5 },
  { name: 'UrbanStruct Infra', industry: 'Smart Infrastructure', role: 'Structural Design Trainee', ctc: 10.5, minCgpa: 6.5 },
  { name: 'DeepInsight Analytics', industry: 'Data Science', role: 'Associate ML Engineer', ctc: 21.0, minCgpa: 7.5 },
  { name: 'FinPulse Capital', industry: 'FinTech & Consulting', role: 'Management Associate', ctc: 17.5, minCgpa: 7.0 },
  { name: 'CyberShield Labs', industry: 'Cybersecurity', role: 'Security Operations Analyst', ctc: 15.5, minCgpa: 7.0 },
  { name: 'Vertex Digital Consulting', industry: 'IT Services', role: 'Graduate Systems Engineer', ctc: 9.5, minCgpa: 6.0 },
];

export async function seedPlacement(collegeId, allStudents) {
  let companyCount = await PlacementCompany.countDocuments({ collegeId });
  if (companyCount > 0) {
    return { companyCount, jobsCount: await JobPosting.countDocuments({ collegeId }) };
  }

  const jobs = [];
  for (let i = 0; i < COMPANIES.length; i++) {
    const c = COMPANIES[i];
    const company = await PlacementCompany.create({
      collegeId,
      name: c.name,
      industry: c.industry,
      website: `https://${c.name.toLowerCase().replace(/\s+/g, '')}.example.test`,
      hrName: `HR Lead (${c.name.split(' ')[0]})`,
      hrEmail: `careers@${c.name.toLowerCase().replace(/\s+/g, '')}.example.test`,
      hrPhone: `+91 80 5550 10${String(i).padStart(2, '0')}`,
    });

    const job = await JobPosting.create({
      collegeId,
      companyId: company._id,
      companyName: c.name,
      roleTitle: c.role,
      packageLpa: c.ctc,
      eligibilityCgpa: c.minCgpa,
      driveDate: new Date(Date.now() + (i + 5) * 24 * 60 * 60 * 1000),
      location: ['Bengaluru', 'Hyderabad', 'Pune', 'Chennai'][i % 4],
      description: `Campus hiring drive for ${c.role} at ${c.name}.`,
      status: 'open',
    });
    jobs.push(job);
  }

  const statuses = ['applied', 'shortlisted', 'interview_scheduled', 'selected', 'rejected'];
  let appCount = 0;

  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    for (let s = 0; s < 5; s++) {
      const student = allStudents[(i * 7 + s * 3) % allStudents.length];
      const status = statuses[(i + s) % statuses.length];
      await PlacementApplication.findOneAndUpdate(
        { jobId: job._id, studentId: student._id },
        {
          $setOnInsert: {
            collegeId,
            jobId: job._id,
            studentId: student._id,
            resumeName: `${student.admissionNumber}_Resume.pdf`,
            interviewDate: ['interview_scheduled', 'selected'].includes(status)
              ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
              : null,
            interviewRound: status === 'selected' ? 'Final HR & Offer' : 'Technical Round 1',
            status,
            offerLetterNumber:
              status === 'selected' ? `OFR-2026-${String(1000 + appCount)}` : '',
          },
        },
        { upsert: true }
      );
      appCount++;
    }
  }

  return { companyCount: COMPANIES.length, jobsCount: jobs.length, applicationsCount: appCount };
}
