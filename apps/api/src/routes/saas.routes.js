import { Router } from 'express';
import { ROLES } from '@edunexus/constants';
import {
  createApiIntegrationController,
  createCampusBranchController,
  exportBackupSnapshotController,
  getSaasOverviewController,
} from '../controllers/saas.controller.js';
import { authenticate, requireRoles } from '../middlewares/auth.js';

const router = Router();
router.use(authenticate);
router.use(requireRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN));

router.get('/overview', getSaasOverviewController);
router.post('/campuses', createCampusBranchController);
router.post('/integrations', createApiIntegrationController);
router.get('/backup/export', exportBackupSnapshotController);

export default router;
