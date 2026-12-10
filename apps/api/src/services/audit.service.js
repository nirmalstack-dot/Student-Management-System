import { AuditLog } from '../models/AuditLog.model.js';

export async function logAudit({
  req = null,
  actor = null,
  action,
  module,
  resourceType = '',
  resourceId = '',
  status = 'success',
  before = null,
  after = null,
  description = '',
  collegeId = null,
  departmentId = null,
}) {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actorId: user?._id || user?.id || null,
      actorName: user?.name || 'System',
      actorRole: user?.roleKey || user?.role?.key || 'system',
      action,
      module,
      resourceType,
      resourceId: resourceId ? String(resourceId) : '',
      collegeId: collegeId || user?.collegeId || null,
      departmentId: departmentId || user?.departmentId || null,
      status,
      before,
      after,
      description,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || '',
      userAgent: req?.headers?.['user-agent'] || '',
    });
  } catch (err) {
    console.error('[AuditLog] Failed to persist audit log:', err.message);
  }
}
