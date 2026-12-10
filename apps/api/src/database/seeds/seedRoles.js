import { ensureDefaultRbacSeed } from '../../services/rbac.service.js';
import { Role } from '../../models/Role.model.js';
import { Permission } from '../../models/Permission.model.js';

export async function seedRolesAndPermissions() {
  await ensureDefaultRbacSeed();
  const [roles, permissions] = await Promise.all([
    Role.find({}).lean(),
    Permission.find({}).lean(),
  ]);
  const roleMap = new Map(roles.map((r) => [r.key, r]));
  const permByCode = new Map(permissions.map((p) => [p.code, p]));
  return { roles, permissions, roleMap, permByCode };
}
