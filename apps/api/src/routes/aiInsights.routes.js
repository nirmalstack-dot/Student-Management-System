import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import {
  getAcademicInsightsController,
  reviewStudentInsightController,
} from '../controllers/aiInsights.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.AI_INSIGHTS, ACTIONS.READ), getAcademicInsightsController);
router.post('/:studentId/review', authorize(MODULES.AI_INSIGHTS, ACTIONS.APPROVE), reviewStudentInsightController);

export default router;
