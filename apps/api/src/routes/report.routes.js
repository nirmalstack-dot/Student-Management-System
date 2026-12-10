import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { exportReportController, getReportsOverviewController } from '../controllers/report.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();
router.use(authenticate);

router.get('/overview', authorize(MODULES.REPORTS, ACTIONS.READ), getReportsOverviewController);
router.get('/export', authorize(MODULES.REPORTS, ACTIONS.EXPORT), exportReportController);

export default router;
