import { ROLES } from '@edunexus/constants';
import { StudentPortfolio } from '../models/StudentPortfolio.model.js';
import { Student } from '../models/Student.model.js';
import { Result } from '../models/Result.model.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const getMyPortfolioController = asyncHandler(async (req, res) => {
  const studentId = req.user.studentProfile?._id || req.query.studentId;
  if (!studentId) {
    // Return list of portfolios for staff/admin/hod
    const filter = buildScopeFilter(req.user, {
      allowDepartmentReadForStaff: true,
      studentField: null,
      staffField: null,
      ownerField: null,
    });
    const list = await StudentPortfolio.find(filter)
      .populate('studentId', 'name admissionNumber email departmentId courseId')
      .lean();
    return sendResponse(res, { message: 'Portfolios fetched', data: { list } });
  }

  const student = await Student.findById(studentId)
    .populate('departmentId', 'name code')
    .populate('courseId', 'name code')
    .lean();
  if (!student) throw new AppError('Student not found', 404, 'STUDENT_NOT_FOUND');
  assertResourceOwnership(req.user, student, { isStudentModel: true });

  const [portfolio, latestResult] = await Promise.all([
    StudentPortfolio.findOne({ studentId }).lean(),
    Result.findOne({ studentId, isPublished: true }).sort({ createdAt: -1 }).lean(),
  ]);

  sendResponse(res, {
    message: 'Portfolio fetched',
    data: {
      student,
      cgpa: latestResult?.cgpa || null,
      portfolio: portfolio || {
        studentId,
        headline: `${student.courseId?.name || 'Engineering'} Student`,
        bio: '',
        skills: [],
        projects: [],
        internships: [],
        certifications: [],
        achievements: [],
        workshops: [],
      },
    },
  });
});

export const upsertMyPortfolioController = asyncHandler(async (req, res) => {
  const studentId = req.user.studentProfile?._id;
  if (!studentId) throw new AppError('Only students can edit their portfolio', 403, 'STUDENT_ONLY');

  const student = await Student.findById(studentId);
  const updated = await StudentPortfolio.findOneAndUpdate(
    { studentId },
    {
      ...req.body,
      collegeId: student.collegeId,
      studentId: student._id,
      userId: req.user._id,
    },
    { upsert: true, new: true }
  );

  sendResponse(res, { message: 'Digital portfolio saved', data: updated });
});
