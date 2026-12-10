import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { grievanceSchema } from '@edunexus/validators';
import {
  createGrievanceController,
  escalateGrievanceController,
  listGrievancesController,
  respondGrievanceController,
  submitGrievanceFeedbackController,
} from '../controllers/grievance.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.GRIEVANCES, ACTIONS.READ), listGrievancesController);
router.post('/', authorize(MODULES.GRIEVANCES, ACTIONS.CREATE), validate(grievanceSchema), createGrievanceController);
router.patch('/:id/respond', authorize(MODULES.GRIEVANCES, ACTIONS.UPDATE), respondGrievanceController);
router.post('/:id/escalate', authorize(MODULES.GRIEVANCES, ACTIONS.UPDATE), escalateGrievanceController);
router.post('/:id/feedback', authorize(MODULES.GRIEVANCES, ACTIONS.CREATE), submitGrievanceFeedbackController);

export default router;
