import crypto from 'crypto';
import mongoose from 'mongoose';
import { ROLES } from '@edunexus/constants';
import { ApiIntegration, CampusBranch } from '../models/Saas.model.js';
import { College } from '../models/College.model.js';
import { User } from '../models/User.model.js';
import { Student } from '../models/Student.model.js';
import { Staff } from '../models/Staff.model.js';
import { Department } from '../models/Department.model.js';
import { Course } from '../models/Course.model.js';
import { AuditLog } from '../models/AuditLog.model.js';
import { logAudit } from '../services/audit.service.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const getSaasOverviewController = asyncHandler(async (req, res) => {
  const scope =
    req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId
      ? { collegeId: req.user.collegeId }
      : {};

  const [colleges, campuses, integrations, usersCount, studentsCount, staffCount, auditCount] =
    await Promise.all([
      College.find(req.user.roleKey === ROLES.SUPER_ADMIN ? {} : { _id: req.user.collegeId }).lean(),
      CampusBranch.find(scope).populate('collegeId', 'name code').lean(),
      ApiIntegration.find(scope).sort({ createdAt: -1 }).lean(),
      User.countDocuments(scope),
      Student.countDocuments(scope),
      Staff.countDocuments(scope),
      AuditLog.countDocuments(scope),
    ]);

  const mem = process.memoryUsage();
  sendResponse(res, {
    message: 'SaaS & system health overview fetched',
    data: {
      colleges,
      campuses,
      integrations,
      health: {
        status: mongoose.connection.readyState === 1 ? 'healthy' : 'degraded',
        dbState: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected',
        uptimeSeconds: Math.floor(process.uptime()),
        memoryRssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
        nodeVersion: process.version,
        metrics: { usersCount, studentsCount, staffCount, auditCount },
      },
    },
  });
});

export const createCampusBranchController = asyncHandler(async (req, res) => {
  let collegeId = req.body.collegeId || req.user.collegeId;
  if (!collegeId && req.user.roleKey === ROLES.SUPER_ADMIN) {
    collegeId = (await College.findOne({}).select('_id').lean())?._id;
  }
  if (!collegeId) throw new AppError('College ID required', 400, 'COLLEGE_REQUIRED');

  const branch = await CampusBranch.create({ ...req.body, collegeId });
  await logAudit({
    req,
    action: 'create',
    module: 'saas',
    resourceType: 'CampusBranch',
    resourceId: branch._id,
    description: `Created campus branch ${branch.name} (${branch.code})`,
  });
  sendResponse(res, { statusCode: 201, message: 'Campus branch added', data: branch });
});

export const createApiIntegrationController = asyncHandler(async (req, res) => {
  let collegeId = req.body.collegeId || req.user.collegeId || null;
  if (!collegeId && req.user.roleKey === ROLES.SUPER_ADMIN) {
    collegeId = (await College.findOne({}).select('_id').lean())?._id || null;
  }

  const rawKey = `ednx_live_${crypto.randomBytes(18).toString('hex')}`;
  const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

  const integration = await ApiIntegration.create({
    collegeId,
    name: req.body.name,
    keyPrefix: rawKey.slice(0, 14),
    keyHash,
    scopes: req.body.scopes || ['students:read', 'attendance:read'],
    webhookUrl: req.body.webhookUrl || '',
    createdBy: req.user._id,
  });

  await logAudit({
    req,
    action: 'create',
    module: 'saas',
    resourceType: 'ApiIntegration',
    resourceId: integration._id,
    description: `Generated API integration key for ${integration.name}`,
  });

  sendResponse(res, {
    statusCode: 201,
    message: 'API key generated (copy now, shown once)',
    data: { integration, apiKey: rawKey },
  });
});

export const exportBackupSnapshotController = asyncHandler(async (req, res) => {
  const scope =
    req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId
      ? { collegeId: req.user.collegeId }
      : {};

  const [departments, courses, students, staff] = await Promise.all([
    Department.find(scope).lean(),
    Course.find(scope).lean(),
    Student.find(scope).lean(),
    Staff.find(scope).lean(),
  ]);

  await logAudit({
    req,
    action: 'export',
    module: 'saas',
    description: `Exported tenant backup snapshot (${students.length} students, ${staff.length} staff)`,
  });

  sendResponse(res, {
    message: 'Tenant backup snapshot generated',
    data: {
      exportedAt: new Date().toISOString(),
      tenantScope: req.user.roleKey === ROLES.SUPER_ADMIN ? 'global' : req.user.collegeId,
      counts: {
        departments: departments.length,
        courses: courses.length,
        students: students.length,
        staff: staff.length,
      },
      snapshot: { departments, courses, students, staff },
    },
  });
});
