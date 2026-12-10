import { buildPaginationMeta } from '@edunexus/shared';
import { College } from '../models/College.model.js';
import { logAudit } from '../services/audit.service.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const listCollegesController = asyncHandler(async (req, res) => {
  const { page = 1, limit = 15, search = '', status = '' } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { city: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [colleges, total] = await Promise.all([
    College.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
    College.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Colleges fetched',
    data: colleges,
    meta: buildPaginationMeta({ total, page, limit }),
  });
});

export const createCollegeController = asyncHandler(async (req, res) => {
  const college = await College.create({
    ...req.body,
    createdBy: req.user.id,
  });

  await logAudit({
    req,
    action: 'create',
    module: 'colleges',
    resourceType: 'College',
    resourceId: college._id,
    after: college.toObject(),
    description: `Created college ${college.name} (${college.code})`,
  });

  sendResponse(res, { statusCode: 201, message: 'College created', data: college });
});

export const updateCollegeController = asyncHandler(async (req, res) => {
  const college = await College.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!college) throw new AppError('College not found', 404, 'COLLEGE_NOT_FOUND');

  await logAudit({
    req,
    action: 'update',
    module: 'colleges',
    resourceType: 'College',
    resourceId: college._id,
    after: req.body,
    description: `Updated college ${college.name}`,
  });

  sendResponse(res, { message: 'College updated', data: college });
});

export const getCollegeController = asyncHandler(async (req, res) => {
  const college = await College.findById(req.params.id).lean();
  if (!college) throw new AppError('College not found', 404, 'COLLEGE_NOT_FOUND');
  sendResponse(res, { message: 'College fetched', data: college });
});
