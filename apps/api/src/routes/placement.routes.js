import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import {
  applyJobController,
  createCompanyController,
  createJobPostingController,
  downloadOfferLetterController,
  getPlacementOverviewController,
  updateApplicationStatusController,
} from '../controllers/placement.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { uploadMiddleware } from '../middlewares/upload.js';

const router = Router();
router.use(authenticate);

router.get('/overview', authorize(MODULES.PLACEMENT, ACTIONS.READ), getPlacementOverviewController);
router.post('/companies', authorize(MODULES.PLACEMENT, ACTIONS.CREATE), createCompanyController);
router.post('/jobs', authorize(MODULES.PLACEMENT, ACTIONS.CREATE), createJobPostingController);
router.post('/jobs/:id/apply', authorize(MODULES.PLACEMENT, ACTIONS.CREATE), uploadMiddleware.single('resume'), applyJobController);
router.patch('/applications/:id', authorize(MODULES.PLACEMENT, ACTIONS.UPDATE), updateApplicationStatusController);
router.get('/applications/:id/offer-letter', authorize(MODULES.PLACEMENT, ACTIONS.READ), downloadOfferLetterController);

export default router;
