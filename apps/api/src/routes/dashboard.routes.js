import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { getDashboardStatsController } from '../controllers/dashboard.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();
router.use(authenticate);

router.get('/stats', authorize(MODULES.DASHBOARD, ACTIONS.READ), getDashboardStatsController);

export default router;
