import { ACTIONS, MODULES, ROLES, SCOPES } from '@edunexus/constants';
import { Permission } from '../models/Permission.model.js';
import { Role } from '../models/Role.model.js';
import { RolePermission } from '../models/RolePermission.model.js';
import { User } from '../models/User.model.js';
import { AppError } from '../utils/appError.js';

const ALL_ACTIONS = Object.values(ACTIONS);
const ALL_MODULES = Object.values(MODULES);

const DEFAULT_ROLE_DEFINITIONS = [
  {
    name: 'Super Admin',
    key: ROLES.SUPER_ADMIN,
    description: 'Global platform authority across all colleges, admins, RBAC, and system settings.',
    scope: SCOPES.GLOBAL,
    isSystem: true,
    permissions: 'ALL',
  },
  {
    name: 'Admin',
    key: ROLES.ADMIN,
    description: 'College-level administrator managing departments, staff, students, exams, fees, and reports.',
    scope: SCOPES.COLLEGE,
    isSystem: true,
    permissions: ALL_MODULES.filter((m) => m !== MODULES.COLLEGES).reduce((acc, m) => {
      acc[m] = ALL_ACTIONS;
      return acc;
    }, {}),
  },
  {
    name: 'Sub Admin',
    key: ROLES.SUB_ADMIN,
    description: 'Delegated administrator with explicitly assigned module permissions.',
    scope: SCOPES.COLLEGE,
    isSystem: true,
    permissions: {
      [MODULES.DASHBOARD]: [ACTIONS.READ],
      [MODULES.STUDENTS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE, ACTIONS.EXPORT],
      [MODULES.ADMISSIONS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE, ACTIONS.APPROVE],
      [MODULES.PARENT_PORTAL]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.APPROVE],
      [MODULES.ATTENDANCE]: [ACTIONS.READ, ACTIONS.EXPORT],
      [MODULES.SMART_ATTENDANCE]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.APPROVE],
      [MODULES.AI_INSIGHTS]: [ACTIONS.READ],
      [MODULES.FEES]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE, ACTIONS.EXPORT],
      [MODULES.PAYMENTS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.EXPORT],
      [MODULES.COMMUNICATION]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.REPORTS]: [ACTIONS.READ, ACTIONS.EXPORT],
      [MODULES.EVENTS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE],
      [MODULES.AI_ASSISTANT]: [ACTIONS.READ, ACTIONS.CREATE],
    },
  },
  {
    name: 'HOD',
    key: ROLES.HOD,
    description: 'Head of Department managing department staff, classes, attendance, and marks verification.',
    scope: SCOPES.DEPARTMENT,
    isSystem: true,
    permissions: {
      [MODULES.DASHBOARD]: [ACTIONS.READ],
      [MODULES.DEPARTMENTS]: [ACTIONS.READ, ACTIONS.UPDATE],
      [MODULES.ACADEMICS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE, ACTIONS.ASSIGN],
      [MODULES.ADMISSIONS]: [ACTIONS.READ, ACTIONS.APPROVE],
      [MODULES.STUDENTS]: [ACTIONS.READ, ACTIONS.UPDATE, ACTIONS.EXPORT],
      [MODULES.STAFF]: [ACTIONS.READ, ACTIONS.ASSIGN, ACTIONS.APPROVE],
      [MODULES.ATTENDANCE]: [ACTIONS.READ, ACTIONS.UPDATE, ACTIONS.APPROVE, ACTIONS.EXPORT],
      [MODULES.SMART_ATTENDANCE]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.APPROVE],
      [MODULES.AI_INSIGHTS]: [ACTIONS.READ, ACTIONS.APPROVE],
      [MODULES.EXAMINATIONS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE],
      [MODULES.ONLINE_EXAMS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE],
      [MODULES.MARKS]: [ACTIONS.READ, ACTIONS.APPROVE, ACTIONS.REJECT, ACTIONS.EXPORT],
      [MODULES.RESULTS]: [ACTIONS.READ, ACTIONS.APPROVE],
      [MODULES.TIMETABLE]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE, ACTIONS.ASSIGN],
      [MODULES.ASSIGNMENTS]: [ACTIONS.READ],
      [MODULES.COMMUNICATION]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.LEAVES]: [ACTIONS.READ, ACTIONS.APPROVE, ACTIONS.REJECT],
      [MODULES.COMPLAINTS]: [ACTIONS.READ, ACTIONS.UPDATE],
      [MODULES.GRIEVANCES]: [ACTIONS.READ, ACTIONS.UPDATE],
      [MODULES.PORTFOLIO]: [ACTIONS.READ],
      [MODULES.REPORTS]: [ACTIONS.READ, ACTIONS.EXPORT],
      [MODULES.EVENTS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.CAMPUS_OPS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.AI_ASSISTANT]: [ACTIONS.READ, ACTIONS.CREATE],
    },
  },
  {
    name: 'Staff',
    key: ROLES.STAFF,
    description: 'Faculty member managing assigned classes, subjects, attendance, assignments, and marks entry.',
    scope: SCOPES.ASSIGNED_CLASS,
    isSystem: true,
    permissions: {
      [MODULES.DASHBOARD]: [ACTIONS.READ],
      [MODULES.ACADEMICS]: [ACTIONS.READ],
      [MODULES.STUDENTS]: [ACTIONS.READ],
      [MODULES.PARENT_PORTAL]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.APPROVE],
      [MODULES.ATTENDANCE]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE],
      [MODULES.SMART_ATTENDANCE]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.AI_INSIGHTS]: [ACTIONS.READ, ACTIONS.APPROVE],
      [MODULES.EXAMINATIONS]: [ACTIONS.READ],
      [MODULES.ONLINE_EXAMS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE],
      [MODULES.MARKS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE],
      [MODULES.TIMETABLE]: [ACTIONS.READ],
      [MODULES.ASSIGNMENTS]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE, ACTIONS.DELETE],
      [MODULES.COMMUNICATION]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.LEAVES]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.COMPLAINTS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.GRIEVANCES]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.PORTFOLIO]: [ACTIONS.READ],
      [MODULES.LIBRARY]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.EVENTS]: [ACTIONS.READ],
      [MODULES.CAMPUS_OPS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.REPORTS]: [ACTIONS.READ],
      [MODULES.AI_ASSISTANT]: [ACTIONS.READ, ACTIONS.CREATE],
    },
  },
  {
    name: 'Student',
    key: ROLES.STUDENT,
    description: 'Student portal access restricted strictly to own academic, attendance, fee, and exam records.',
    scope: SCOPES.OWN,
    isSystem: true,
    permissions: {
      [MODULES.DASHBOARD]: [ACTIONS.READ],
      [MODULES.STUDENTS]: [ACTIONS.READ],
      [MODULES.ATTENDANCE]: [ACTIONS.READ],
      [MODULES.SMART_ATTENDANCE]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.EXAMINATIONS]: [ACTIONS.READ],
      [MODULES.ONLINE_EXAMS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.RESULTS]: [ACTIONS.READ, ACTIONS.EXPORT],
      [MODULES.FEES]: [ACTIONS.READ],
      [MODULES.PAYMENTS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.TIMETABLE]: [ACTIONS.READ],
      [MODULES.ASSIGNMENTS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.COMMUNICATION]: [ACTIONS.READ],
      [MODULES.LEAVES]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.COMPLAINTS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.GRIEVANCES]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.PORTFOLIO]: [ACTIONS.READ, ACTIONS.CREATE, ACTIONS.UPDATE, ACTIONS.DELETE],
      [MODULES.LIBRARY]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.HOSTEL]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.TRANSPORT]: [ACTIONS.READ],
      [MODULES.PLACEMENT]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.CERTIFICATES]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.CAMPUS_OPS]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.EVENTS]: [ACTIONS.READ],
      [MODULES.AI_ASSISTANT]: [ACTIONS.READ, ACTIONS.CREATE],
    },
  },
  {
    name: 'Parent',
    key: ROLES.PARENT,
    description: 'Parent portal access restricted strictly to verified linked children records.',
    scope: SCOPES.OWN,
    isSystem: true,
    permissions: {
      [MODULES.DASHBOARD]: [ACTIONS.READ],
      [MODULES.PARENT_PORTAL]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.ATTENDANCE]: [ACTIONS.READ],
      [MODULES.RESULTS]: [ACTIONS.READ],
      [MODULES.FEES]: [ACTIONS.READ],
      [MODULES.PAYMENTS]: [ACTIONS.READ],
      [MODULES.ASSIGNMENTS]: [ACTIONS.READ],
      [MODULES.COMMUNICATION]: [ACTIONS.READ, ACTIONS.CREATE],
      [MODULES.EVENTS]: [ACTIONS.READ],
      [MODULES.AI_ASSISTANT]: [ACTIONS.READ, ACTIONS.CREATE],
    },
  },
];

export async function ensureDefaultRbacSeed() {
  const permOps = [];
  for (const module of ALL_MODULES) {
    for (const action of ALL_ACTIONS) {
      const code = `${module}:${action}`;
      permOps.push({
        updateOne: {
          filter: { code },
          update: {
            $setOnInsert: {
              module,
              action,
              code,
              description: `${action} access on ${module}`,
            },
          },
          upsert: true,
        },
      });
    }
  }
  await Permission.bulkWrite(permOps);

  const allPerms = await Permission.find({}).lean();
  const permByCode = new Map(allPerms.map((p) => [p.code, p._id]));

  for (const def of DEFAULT_ROLE_DEFINITIONS) {
    let role = await Role.findOne({ key: def.key });
    if (!role) {
      role = await Role.create({
        name: def.name,
        key: def.key,
        description: def.description,
        scope: def.scope,
        isSystem: def.isSystem,
        isActive: true,
      });
    }

    if (def.permissions === 'ALL') {
      const existingCount = await RolePermission.countDocuments({ roleId: role._id });
      if (existingCount < allPerms.length) {
        await RolePermission.insertMany(
          allPerms.map((p) => ({ roleId: role._id, permissionId: p._id })),
          { ordered: false }
        ).catch(() => {});
      }
    } else {
      const targetPermIds = [];
      for (const [mod, actions] of Object.entries(def.permissions)) {
        for (const act of actions) {
          const pid = permByCode.get(`${mod}:${act}`);
          if (pid) targetPermIds.push(pid);
        }
      }
      if (targetPermIds.length > 0) {
        await RolePermission.insertMany(
          targetPermIds.map((permissionId) => ({ roleId: role._id, permissionId })),
          { ordered: false }
        ).catch(() => {});
      }
    }
  }
}

export async function resolveUserPermissions(user) {
  if (!user) return [];
  if (user.roleKey === ROLES.SUPER_ADMIN) {
    return await Permission.find({}).select('module action code description').lean();
  }

  const roleMappings = await RolePermission.find({ roleId: user.roleId })
    .populate('permissionId', 'module action code description')
    .lean();

  const permMap = new Map();
  for (const mapping of roleMappings) {
    if (mapping.permissionId) {
      permMap.set(String(mapping.permissionId._id), mapping.permissionId);
    }
  }

  if (user.extraPermissionIds?.length) {
    const extras = await Permission.find({ _id: { $in: user.extraPermissionIds } })
      .select('module action code description')
      .lean();
    for (const p of extras) {
      permMap.set(String(p._id), p);
    }
  }

  if (user.revokedPermissionIds?.length) {
    for (const id of user.revokedPermissionIds) {
      permMap.delete(String(id));
    }
  }

  return Array.from(permMap.values());
}

export async function listRolesWithPermissions() {
  const roles = await Role.find({}).sort({ isSystem: -1, name: 1 }).lean();
  const mappings = await RolePermission.find({})
    .populate('permissionId', 'module action code description')
    .lean();

  const byRole = new Map();
  for (const m of mappings) {
    const rid = String(m.roleId);
    if (!byRole.has(rid)) byRole.set(rid, []);
    if (m.permissionId) byRole.get(rid).push(m.permissionId);
  }

  return roles.map((r) => ({
    ...r,
    permissions: byRole.get(String(r._id)) || [],
  }));
}

export async function updateRolePermissions(roleId, permissionIds = [], actorId = null) {
  const role = await Role.findById(roleId);
  if (!role) throw new AppError('Role not found', 404, 'ROLE_NOT_FOUND');
  if (role.key === ROLES.SUPER_ADMIN) {
    throw new AppError('Super Admin permissions cannot be restricted', 400, 'SYSTEM_ROLE_LOCKED');
  }

  await RolePermission.deleteMany({ roleId: role._id });
  if (permissionIds.length > 0) {
    await RolePermission.insertMany(
      permissionIds.map((permissionId) => ({
        roleId: role._id,
        permissionId,
        grantedBy: actorId,
      })),
      { ordered: false }
    );
  }
  return listRolesWithPermissions();
}

export async function assignUserRoleAndPermissions(userId, { roleId, extraPermissionIds, revokedPermissionIds, departmentId, collegeId }) {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  if (roleId) {
    const role = await Role.findById(roleId);
    if (!role) throw new AppError('Role not found', 404, 'ROLE_NOT_FOUND');
    user.roleId = role._id;
    user.roleKey = role.key;
  }
  if (Array.isArray(extraPermissionIds)) user.extraPermissionIds = extraPermissionIds;
  if (Array.isArray(revokedPermissionIds)) user.revokedPermissionIds = revokedPermissionIds;
  if (departmentId !== undefined) user.departmentId = departmentId || null;
  if (collegeId !== undefined) user.collegeId = collegeId || null;

  await user.save();
  return user;
}
