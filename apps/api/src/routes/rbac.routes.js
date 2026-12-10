import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { registerUserSchema, roleSchema } from '@edunexus/validators';
import {
  createRoleController,
  createUserController,
  listAuditLogsController,
  listPermissionsController,
  listRolesController,
  listUsersController,
  toggleUserStatusController,
  updateRolePermissionsController,
  updateUserRoleController,
} from '../controllers/rbac.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/permissions', authorize(MODULES.PERMISSIONS, ACTIONS.READ), listPermissionsController);
router.get('/roles', authorize(MODULES.ROLES, ACTIONS.READ), listRolesController);
router.post('/roles', authorize(MODULES.ROLES, ACTIONS.CREATE), validate(roleSchema), createRoleController);
router.put('/roles/:id/permissions', authorize(MODULES.PERMISSIONS, ACTIONS.ASSIGN), updateRolePermissionsController);

router.get('/users', authorize(MODULES.USERS, ACTIONS.READ), listUsersController);
router.post('/users', authorize(MODULES.USERS, ACTIONS.CREATE), validate(registerUserSchema), createUserController);
router.put('/users/:id/role', authorize(MODULES.ROLES, ACTIONS.ASSIGN), updateUserRoleController);
router.patch('/users/:id/status', authorize(MODULES.USERS, ACTIONS.UPDATE), toggleUserStatusController);

router.get('/audit-logs', authorize(MODULES.AUDIT_LOGS, ACTIONS.READ), listAuditLogsController);

export default router;
