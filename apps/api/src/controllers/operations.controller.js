import { ROLES } from '@edunexus/constants';
import {
  CampusFeedback,
  CampusVisitor,
  CollegeExpense,
  InventoryItem,
  LabFacility,
  LostFoundItem,
  ResearchProject,
  ScholarshipProgram,
  StudentClub,
} from '../models/CampusOperations.model.js';
import { CampusEvent } from '../models/CampusService.model.js';
import { Student } from '../models/Student.model.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

const MODELS = {
  events: CampusEvent,
  labs: LabFacility,
  inventory: InventoryItem,
  visitors: CampusVisitor,
  clubs: StudentClub,
  feedback: CampusFeedback,
  research: ResearchProject,
  scholarships: ScholarshipProgram,
  expenses: CollegeExpense,
  lost_found: LostFoundItem,
};

export const getOperationsOverviewController = asyncHandler(async (req, res) => {
  const scope =
    req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId
      ? { collegeId: req.user.collegeId }
      : {};

  const [
    events,
    labs,
    inventory,
    visitors,
    alumni,
    clubs,
    feedback,
    research,
    scholarships,
    expenses,
    lostFound,
  ] = await Promise.all([
    CampusEvent.find(scope).sort({ eventDate: 1 }).lean(),
    LabFacility.find(scope).sort({ name: 1 }).lean(),
    InventoryItem.find(scope).sort({ itemName: 1 }).lean(),
    CampusVisitor.find(scope).sort({ checkInAt: -1 }).limit(30).lean(),
    Student.find({ ...scope, status: 'alumni' }).populate('departmentId', 'name code').lean(),
    StudentClub.find(scope).sort({ name: 1 }).lean(),
    CampusFeedback.find(scope).sort({ createdAt: -1 }).limit(30).lean(),
    ResearchProject.find(scope).sort({ createdAt: -1 }).lean(),
    ScholarshipProgram.find(scope).sort({ createdAt: -1 }).lean(),
    CollegeExpense.find(scope).sort({ expenseDate: -1 }).lean(),
    LostFoundItem.find(scope).sort({ createdAt: -1 }).lean(),
  ]);

  sendResponse(res, {
    message: 'Campus operations data fetched',
    data: {
      events,
      labs,
      inventory,
      visitors,
      alumni,
      clubs,
      feedback,
      research,
      scholarships,
      expenses,
      lostFound,
    },
  });
});

export const createOperationRecordController = asyncHandler(async (req, res) => {
  const { category } = req.params;
  const Model = MODELS[category];
  if (!Model) throw new AppError(`Unknown operations category: ${category}`, 400, 'INVALID_CATEGORY');

  const collegeId = req.body.collegeId || req.user.collegeId;
  const payload = {
    ...req.body,
    collegeId,
    createdBy: req.user._id,
    submittedBy: req.user._id,
    recordedBy: req.user._id,
    reportedBy: req.user._id,
  };
  if (category === 'visitors' && !payload.badgeNumber) {
    payload.badgeNumber = `VIS-${String(Date.now()).slice(-4)}`;
  }

  const created = await Model.create(payload);
  sendResponse(res, { statusCode: 201, message: `${category} record created`, data: created });
});

export const updateOperationActionController = asyncHandler(async (req, res) => {
  const { category, id } = req.params;
  if (category === 'clubs' && req.body.action === 'join') {
    const club = await StudentClub.findByIdAndUpdate(
      id,
      { $addToSet: { memberUserIds: req.user._id } },
      { new: true }
    );
    return sendResponse(res, { message: 'Joined student club', data: club });
  }
  if (category === 'scholarships' && req.body.action === 'apply' && req.user.studentProfile?._id) {
    const sch = await ScholarshipProgram.findByIdAndUpdate(
      id,
      { $addToSet: { applicantStudentIds: req.user.studentProfile._id } },
      { new: true }
    );
    return sendResponse(res, { message: 'Applied for scholarship', data: sch });
  }
  if (category === 'lost_found') {
    const item = await LostFoundItem.findByIdAndUpdate(id, { status: 'claimed' }, { new: true });
    return sendResponse(res, { message: 'Item marked claimed', data: item });
  }
  if (category === 'expenses') {
    const exp = await CollegeExpense.findByIdAndUpdate(
      id,
      { status: req.body.status || 'approved' },
      { new: true }
    );
    return sendResponse(res, { message: 'Expense status updated', data: exp });
  }
  throw new AppError('Unsupported operation update', 400, 'INVALID_ACTION');
});
