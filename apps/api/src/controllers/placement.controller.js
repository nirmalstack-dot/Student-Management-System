import PDFDocument from 'pdfkit';
import { ROLES } from '@edunexus/constants';
import { JobPosting, PlacementApplication, PlacementCompany } from '../models/Placement.model.js';
import { Result } from '../models/Result.model.js';
import { Notification } from '../models/Communication.model.js';
import { logAudit } from '../services/audit.service.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const getPlacementOverviewController = asyncHandler(async (req, res) => {
  const scope =
    req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId
      ? { collegeId: req.user.collegeId }
      : {};

  const appFilter = { ...scope };
  if (req.user.roleKey === ROLES.STUDENT && req.user.studentProfile?._id) {
    appFilter.studentId = req.user.studentProfile._id;
  }

  const [companies, jobs, applications] = await Promise.all([
    PlacementCompany.find(scope).sort({ name: 1 }).lean(),
    JobPosting.find(scope).sort({ driveDate: 1 }).lean(),
    PlacementApplication.find(appFilter)
      .populate('jobId', 'companyName roleTitle packageLpa driveDate')
      .populate('studentId', 'name admissionNumber email')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const selectedApps = applications.filter((a) => a.status === 'selected');
  const packages = selectedApps.map((a) => a.jobId?.packageLpa || 0).filter(Boolean);

  sendResponse(res, {
    message: 'Placement overview fetched',
    data: {
      companies,
      jobs,
      applications,
      analytics: {
        totalCompanies: companies.length,
        activeJobs: jobs.length,
        totalApplications: applications.length,
        selectedCount: selectedApps.length,
        highestPackageLpa: packages.length ? Math.max(...packages) : 0,
      },
    },
  });
});

export const createCompanyController = asyncHandler(async (req, res) => {
  const company = await PlacementCompany.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Company registered', data: company });
});

export const createJobPostingController = asyncHandler(async (req, res) => {
  const job = await JobPosting.create({
    ...req.body,
    collegeId: req.body.collegeId || req.user.collegeId,
  });
  sendResponse(res, { statusCode: 201, message: 'Job posting published', data: job });
});

export const applyJobController = asyncHandler(async (req, res) => {
  const studentId = req.user.studentProfile?._id;
  if (!studentId) throw new AppError('Student profile required', 403, 'STUDENT_ONLY');

  const job = await JobPosting.findById(req.params.id);
  if (!job) throw new AppError('Job posting not found', 404, 'NOT_FOUND');

  const latestResult = await Result.findOne({ studentId, isPublished: true }).sort({ createdAt: -1 }).lean();
  const cgpa = latestResult?.cgpa ?? 7.5;
  if (cgpa < (job.eligibilityCgpa || 0)) {
    throw new AppError(
      `Eligibility criteria not met: minimum CGPA ${job.eligibilityCgpa} required (yours: ${cgpa})`,
      400,
      'ELIGIBILITY_FAILED'
    );
  }

  const appDoc = await PlacementApplication.findOneAndUpdate(
    { jobId: job._id, studentId },
    {
      collegeId: job.collegeId,
      jobId: job._id,
      studentId,
      resumeUrl: req.file ? `/uploads/${req.file.filename}` : req.body.resumeUrl || '',
      resumeName: req.file ? req.file.originalname : 'Profile_Resume.pdf',
      status: 'applied',
    },
    { upsert: true, new: true }
  );

  sendResponse(res, { statusCode: 201, message: 'Applied to job posting', data: appDoc });
});

export const updateApplicationStatusController = asyncHandler(async (req, res) => {
  const appDoc = await PlacementApplication.findById(req.params.id).populate('studentId').populate('jobId');
  if (!appDoc) throw new AppError('Application not found', 404, 'NOT_FOUND');

  const { status, interviewDate, interviewRound, remarks } = req.body;
  if (status) appDoc.status = status;
  if (interviewDate) appDoc.interviewDate = new Date(interviewDate);
  if (interviewRound) appDoc.interviewRound = interviewRound;
  if (remarks !== undefined) appDoc.remarks = remarks;

  if (status === 'selected' && !appDoc.offerLetterNumber) {
    appDoc.offerLetterNumber = `OFR-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
  }
  await appDoc.save();

  if (appDoc.studentId?.userId) {
    await Notification.create({
      collegeId: appDoc.collegeId,
      userId: appDoc.studentId.userId,
      title: `Placement Update: ${appDoc.jobId?.companyName}`,
      message: `Your application status for ${appDoc.jobId?.roleTitle} is now ${appDoc.status.toUpperCase()}.`,
      category: 'system',
      link: '/placement',
    });
  }

  await logAudit({
    req,
    action: 'update',
    module: 'placement',
    resourceType: 'PlacementApplication',
    resourceId: appDoc._id,
    description: `Updated placement application to ${appDoc.status}`,
  });

  sendResponse(res, { message: 'Application updated', data: appDoc });
});

export const downloadOfferLetterController = asyncHandler(async (req, res) => {
  const appDoc = await PlacementApplication.findById(req.params.id)
    .populate('studentId', 'name admissionNumber email')
    .populate('jobId', 'companyName roleTitle packageLpa location')
    .lean();

  if (!appDoc || appDoc.status !== 'selected') {
    throw new AppError('Offer letter available only for selected candidates', 400, 'NOT_SELECTED');
  }

  if (
    req.user.roleKey === ROLES.STUDENT &&
    String(appDoc.studentId?._id) !== String(req.user.studentProfile?._id)
  ) {
    throw new AppError('Forbidden', 403, 'OWNERSHIP_FORBIDDEN');
  }

  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="Offer_${appDoc.offerLetterNumber}.pdf"`);
  doc.pipe(res);

  doc.fontSize(20).fillColor('#635BFF').text(appDoc.jobId?.companyName || 'Employer');
  doc.fontSize(12).fillColor('#111827').text(`Offer Letter Ref: ${appDoc.offerLetterNumber}`);
  doc.moveDown();
  doc.fontSize(11).text(`Dear ${appDoc.studentId?.name} (${appDoc.studentId?.admissionNumber}),`);
  doc.moveDown();
  doc.text(
    `Congratulations! We are pleased to extend an offer for the position of ${appDoc.jobId?.roleTitle} with an annual compensation package of ${appDoc.jobId?.packageLpa} LPA at ${appDoc.jobId?.location}.`
  );
  doc.moveDown(2);
  doc.text('Issued via EduNexus Enterprise Placement Cell.');
  doc.end();
});
