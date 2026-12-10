import bcrypt from 'bcryptjs';
import { ROLES } from '@edunexus/constants';
import { env } from '../../config/env.js';
import { User } from '../../models/User.model.js';
import { SEED_PASSWORD } from './seedDataConfig.js';

export async function getSharedPasswordHash() {
  return bcrypt.hash(SEED_PASSWORD, env.bcryptRounds);
}

export async function seedSuperAdmin(roleMap, passwordHash) {
  const role = roleMap.get(ROLES.SUPER_ADMIN);
  return User.findOneAndUpdate(
    { email: 'superadmin@edunexus.test' },
    {
      $setOnInsert: {
        name: 'Dr. Vikram Sethi',
        email: 'superadmin@edunexus.test',
        passwordHash,
        phone: '+91 9800000001',
        avatarUrl: 'https://placehold.co/120x120/635BFF/FFFFFF?text=VS',
        roleId: role._id,
        roleKey: ROLES.SUPER_ADMIN,
        collegeId: null,
        departmentId: null,
        isActive: true,
        lastLoginAt: new Date(Date.now() - 2 * 3600 * 1000),
      },
    },
    { upsert: true, new: true }
  );
}

export async function seedCollegeAdminAndSubAdmins(collegeId, roleMap, permByCode, passwordHash) {
  const adminRole = roleMap.get(ROLES.ADMIN);
  const subAdminRole = roleMap.get(ROLES.SUB_ADMIN);

  const admin = await User.findOneAndUpdate(
    { email: 'admin@edunexus.test' },
    {
      $setOnInsert: {
        name: 'Anand Rajagopal',
        email: 'admin@edunexus.test',
        passwordHash,
        phone: '+91 9800000002',
        avatarUrl: 'https://placehold.co/120x120/8B5CF6/FFFFFF?text=AR',
        roleId: adminRole._id,
        roleKey: ROLES.ADMIN,
        collegeId,
        departmentId: null,
        isActive: true,
        lastLoginAt: new Date(Date.now() - 3600 * 1000),
      },
    },
    { upsert: true, new: true }
  );

  // Sub Admin 1: Admissions & Student Affairs
  const sub1ExtraPerms = ['admissions:read', 'admissions:create', 'admissions:update', 'admissions:approve', 'certificates:read', 'certificates:approve']
    .map((c) => permByCode.get(c)?._id)
    .filter(Boolean);

  const subAdmin1 = await User.findOneAndUpdate(
    { email: 'subadmin1@edunexus.test' },
    {
      $setOnInsert: {
        name: 'Meera Subramanian',
        email: 'subadmin1@edunexus.test',
        passwordHash,
        phone: '+91 9800000003',
        avatarUrl: 'https://placehold.co/120x120/38BDF8/FFFFFF?text=MS',
        roleId: subAdminRole._id,
        roleKey: ROLES.SUB_ADMIN,
        collegeId,
        extraPermissionIds: sub1ExtraPerms,
        isActive: true,
        lastLoginAt: new Date(Date.now() - 5 * 3600 * 1000),
      },
    },
    { upsert: true, new: true }
  );

  // Sub Admin 2: Fees, Library & Transport Operations
  const sub2ExtraPerms = ['library:read', 'library:create', 'library:assign', 'transport:read', 'transport:update', 'hostel:read', 'hostel:approve']
    .map((c) => permByCode.get(c)?._id)
    .filter(Boolean);

  const subAdmin2 = await User.findOneAndUpdate(
    { email: 'subadmin2@edunexus.test' },
    {
      $setOnInsert: {
        name: 'Raghavendra Menon',
        email: 'subadmin2@edunexus.test',
        passwordHash,
        phone: '+91 9800000004',
        avatarUrl: 'https://placehold.co/120x120/10B981/FFFFFF?text=RM',
        roleId: subAdminRole._id,
        roleKey: ROLES.SUB_ADMIN,
        collegeId,
        extraPermissionIds: sub2ExtraPerms,
        isActive: true,
        lastLoginAt: new Date(Date.now() - 8 * 3600 * 1000),
      },
    },
    { upsert: true, new: true }
  );

  return { admin, subAdmins: [subAdmin1, subAdmin2] };
}
