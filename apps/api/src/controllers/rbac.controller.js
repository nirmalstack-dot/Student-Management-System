import { buildPaginationMeta } from '@edunexus/shared';
import { Permission } from '../models/Permission.model.js';
import { Role } from '../models/Role.model.js';
import { User } from '../models/User.model.js';
import { AuditLog } from '../models/AuditLog.model.js';
import * as rbacService from '../services/rbac.service.js';
import * as authService from '../services/auth.service.js';
import { logAudit } from '../services/audit.service.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';
import { buildDateRange, buildSearchRegex, buildSort, parsePagination } from '../utils/listQuery.js';
import { ROLES } from '@edunexus/constants';

export const listPermissionsController = asyncHandler(async (_req, res) => {
  const permissions = await Permission.find({}).sort({ module: 1, action: 1 }).lean();
  sendResponse(res, { message: 'Permissions fetched', data: permissions });
});

export const listRolesController = asyncHandler(async (_req, res) => {
  const roles = await rbacService.listRolesWithPermissions();
  sendResponse(res, { message: 'Roles fetched', data: roles });
});

export const createRoleController = asyncHandler(async (req, res) => {
  const { name, key, description, scope, permissions = [] } = req.body;
  const existing = await Role.findOne({ key });
  if (existing) throw new AppError('Role key already exists', 409, 'ROLE_EXISTS');

  const role = await Role.create({ name, key, description, scope, isSystem: false });
  if (permissions.length) {
    await rbacService.updateRolePermissions(role._id, permissions, req.user.id);
  }

  await logAudit({
    req,
    action: 'create',
    module: 'roles',
    resourceType: 'Role',
    resourceId: role._id,
    after: role.toObject(),
    description: `Created custom role ${role.name}`,
  });

  const roles = await rbacService.listRolesWithPermissions();
  sendResponse(res, { statusCode: 201, message: 'Role created', data: roles });
});

export const updateRolePermissionsController = asyncHandler(async (req, res) => {
  const roles = await rbacService.updateRolePermissions(
    req.params.id,
    req.body.permissionIds || [],
    req.user.id
  );
  await logAudit({
    req,
    action: 'update',
    module: 'permissions',
    resourceType: 'RolePermission',
    resourceId: req.params.id,
    after: { count: (req.body.permissionIds || []).length },
    description: `Updated permissions for role ${req.params.id}`,
  });
  sendResponse(res, { message: 'Role permissions updated', data: roles });
});

export const listUsersController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 15,
    search = '',
    roleKey = '',
    isActive,
    startDate = '',
    endDate = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;
  const filter = {};
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }
  if (roleKey) filter.roleKey = roleKey;
  if (isActive !== undefined && isActive !== '') filter.isActive = isActive === 'true';
  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.createdAt = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['createdAt', 'name', 'email', 'roleKey', 'lastLoginAt'],
    defaultSort: { createdAt: -1 },
  });

  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('roleId', 'name key scope')
      .populate('collegeId', 'name code')
      .populate('departmentId', 'name code')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    User.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Users fetched',
    data: users,
    meta: toMeta(total),
  });
});

export const createUserController = asyncHandler(async (req, res) => {
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.body.roleKey === ROLES.SUPER_ADMIN) {
    throw new AppError('Only Super Admin can create Super Admin accounts', 403, 'FORBIDDEN');
  }
  const user = await authService.createManagedUser(req.body, req.user);
  sendResponse(res, { statusCode: 201, message: 'User created', data: user });
});

export const updateUserRoleController = asyncHandler(async (req, res) => {
  const user = await rbacService.assignUserRoleAndPermissions(req.params.id, req.body);
  await logAudit({
    req,
    action: 'assign',
    module: 'roles',
    resourceType: 'User',
    resourceId: user._id,
    after: { roleKey: user.roleKey, departmentId: user.departmentId },
    description: `Updated role/permissions for user ${user.email}`,
  });
  sendResponse(res, { message: 'User role & permissions updated', data: user });
});

export const toggleUserStatusController = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  if (String(user._id) === String(req.user.id)) {
    throw new AppError('You cannot deactivate your own account', 400, 'SELF_DEACTIVATE');
  }
  user.isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : !user.isActive;
  await user.save();

  await logAudit({
    req,
    action: 'update',
    module: 'users',
    resourceType: 'User',
    resourceId: user._id,
    after: { isActive: user.isActive },
    description: `${user.isActive ? 'Activated' : 'Deactivated'} user ${user.email}`,
  });

  sendResponse(res, { message: 'User status updated', data: user });
});

export const listAuditLogsController = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    module = '',
    action = '',
    status = '',
    search = '',
    startDate = '',
    endDate = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;
  const filter = {};
  if (req.user.roleKey !== ROLES.SUPER_ADMIN && req.user.collegeId) {
    filter.collegeId = req.user.collegeId;
  }
  if (module) filter.module = module;
  if (action) filter.action = action;
  if (status) filter.status = status;

  const dateRange = buildDateRange({ startDate, endDate });
  if (dateRange) filter.createdAt = dateRange;

  const regex = buildSearchRegex(search);
  if (regex) {
    filter.$or = [{ actorName: regex }, { description: regex }, { module: regex }];
  }

  const { skip, limitNum, toMeta } = parsePagination({ page, limit });
  const sort = buildSort({
    sortBy,
    sortOrder,
    allowedFields: ['createdAt', 'actorName', 'module', 'action', 'status'],
    defaultSort: { createdAt: -1 },
  });

  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort(sort).skip(skip).limit(limitNum).lean(),
    AuditLog.countDocuments(filter),
  ]);

  sendResponse(res, {
    message: 'Audit logs fetched',
    data: logs,
    meta: toMeta(total),
  });
});
