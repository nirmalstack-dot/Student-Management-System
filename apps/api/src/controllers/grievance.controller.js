import { ROLES } from '@edunexus/constants';
import { Grievance } from '../models/Grievance.model.js';
import { logAudit } from '../services/audit.service.js';
import { assertResourceOwnership, buildScopeFilter } from '../middlewares/auth.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

function maskAnonymous(grievance, viewer) {
  const isOwner = String(grievance.submittedBy) === String(viewer._id);
  if (grievance.isAnonymous && !isOwner) {
    return {
      ...grievance,
      submittedBy: null,
      submittedByName: 'Anonymous Student',
    };
  }
  return grievance;
}

export const listGrievancesController = asyncHandler(async (req, res) => {
  const { status = '', priority = '' } = req.query;
  const filter = buildScopeFilter(req.user, {
    allowDepartmentReadForStaff: false,
    studentField: null,
    staffField: null,
    ownerField: 'submittedBy',
  });
  if (req.user.roleKey === ROLES.STAFF) {
    filter.submittedBy = req.user._id;
  }
  if (status) filter.status = status;
  if (priority) filter.priority = priority;

  const list = await Grievance.find(filter)
    .populate('departmentId', 'name code')
    .sort({ createdAt: -1 })
    .lean();

  sendResponse(res, {
    message: 'Grievances fetched',
    data: list.map((g) => maskAnonymous(g, req.user)),
  });
});

export const createGrievanceController = asyncHandler(async (req, res) => {
  const count = await Grievance.countDocuments({ collegeId: req.user.collegeId });
  const ticketNumber = `GRV-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

  const doc = await Grievance.create({
    ...req.body,
    collegeId: req.user.collegeId || req.body.collegeId,
    departmentId: req.body.departmentId || req.user.departmentId || null,
    ticketNumber,
    submittedBy: req.user._id,
    submittedByName: req.body.isAnonymous ? 'Anonymous' : req.user.name,
  });

  await logAudit({
    req,
    action: 'create',
    module: 'grievances',
    resourceType: 'Grievance',
    resourceId: doc._id,
    description: `Submitted grievance ticket ${ticketNumber} (${doc.isAnonymous ? 'Anonymous' : 'Named'})`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: `Grievance ticket ${ticketNumber} created`,
    data: maskAnonymous(doc.toObject(), req.user),
  });
});

export const respondGrievanceController = asyncHandler(async (req, res) => {
  const doc = await Grievance.findById(req.params.id);
  assertResourceOwnership(req.user, doc);

  if (req.body.message) {
    doc.responses.push({
      authorId: req.user._id,
      authorName: doc.isAnonymous && String(doc.submittedBy) === String(req.user._id) ? 'Anonymous Student' : req.user.name,
      authorRole: req.user.roleKey,
      message: req.body.message,
    });
  }
  if (req.body.status) {
    doc.status = req.body.status;
    if (req.body.status === 'resolved' || req.body.status === 'closed') {
      doc.resolvedAt = new Date();
    }
  }
  await doc.save();
  sendResponse(res, { message: 'Grievance updated', data: maskAnonymous(doc.toObject(), req.user) });
});

export const escalateGrievanceController = asyncHandler(async (req, res) => {
  const doc = await Grievance.findById(req.params.id);
  assertResourceOwnership(req.user, doc);

  doc.status = 'escalated';
  doc.escalationLevel = (doc.escalationLevel || 0) + 1;
  doc.escalatedAt = new Date();
  doc.priority = 'critical';
  doc.responses.push({
    authorId: req.user._id,
    authorName: req.user.name,
    authorRole: req.user.roleKey,
    message: req.body.reason || `Escalated to Level ${doc.escalationLevel} administration.`,
  });
  await doc.save();

  sendResponse(res, { message: `Ticket ${doc.ticketNumber} escalated`, data: doc });
});

export const submitGrievanceFeedbackController = asyncHandler(async (req, res) => {
  const doc = await Grievance.findById(req.params.id);
  if (!doc) throw new AppError('Grievance not found', 404, 'NOT_FOUND');
  if (String(doc.submittedBy) !== String(req.user._id)) {
    throw new AppError('Only the submitter can provide resolution feedback', 403, 'OWNERSHIP_FORBIDDEN');
  }

  doc.resolutionFeedback = {
    rating: Number(req.body.rating || 5),
    comment: req.body.comment || '',
  };
  await doc.save();
  sendResponse(res, { message: 'Resolution feedback recorded', data: doc });
});
