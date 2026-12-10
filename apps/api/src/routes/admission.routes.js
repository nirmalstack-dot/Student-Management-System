import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { admissionApplicationSchema } from '@edunexus/validators';
import {
  confirmAdmissionController,
  createAdmissionController,
  getAdmissionAnalyticsController,
  getMeritListController,
  listAdmissionsController,
  updateAdmissionStageController,
} from '../controllers/admission.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.ADMISSIONS, ACTIONS.READ), listAdmissionsController);
router.get('/analytics', authorize(MODULES.ADMISSIONS, ACTIONS.READ), getAdmissionAnalyticsController);
router.get('/merit-list', authorize(MODULES.ADMISSIONS, ACTIONS.READ), getMeritListController);
router.post('/', authorize(MODULES.ADMISSIONS, ACTIONS.CREATE), validate(admissionApplicationSchema), createAdmissionController);
router.patch('/:id/stage', authorize(MODULES.ADMISSIONS, ACTIONS.UPDATE), updateAdmissionStageController);
router.post('/:id/confirm', authorize(MODULES.ADMISSIONS, ACTIONS.APPROVE), confirmAdmissionController);

export default router;
