import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { examinationSchema, marksEntrySchema } from '@edunexus/validators';
import {
  createExaminationController,
  deleteExaminationController,
  enterMarksController,
  listExaminationsController,
  listMarksController,
  listResultsController,
  publishResultsController,
  requestMarkCorrectionController,
  updateExaminationController,
  verifyMarksController,
} from '../controllers/examination.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

// Examinations
router.get('/examinations', authorize(MODULES.EXAMINATIONS, ACTIONS.READ), listExaminationsController);
router.post('/examinations', authorize(MODULES.EXAMINATIONS, ACTIONS.CREATE), validate(examinationSchema), createExaminationController);
router.put('/examinations/:id', authorize(MODULES.EXAMINATIONS, ACTIONS.UPDATE), updateExaminationController);
router.delete('/examinations/:id', authorize(MODULES.EXAMINATIONS, ACTIONS.DELETE), deleteExaminationController);

// Marks
router.get('/marks', authorize(MODULES.MARKS, ACTIONS.READ), listMarksController);
router.post('/marks', authorize(MODULES.MARKS, ACTIONS.CREATE), validate(marksEntrySchema), enterMarksController);
router.post('/marks/verify', authorize(MODULES.MARKS, ACTIONS.APPROVE), verifyMarksController);
router.post('/marks/:id/correction-request', authorize(MODULES.MARKS, ACTIONS.UPDATE), requestMarkCorrectionController);

// Results
router.get('/results', authorize(MODULES.RESULTS, ACTIONS.READ), listResultsController);
router.post('/results/publish', authorize(MODULES.RESULTS, ACTIONS.APPROVE), publishResultsController);

export default router;
