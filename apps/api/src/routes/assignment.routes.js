import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { assignmentSchema } from '@edunexus/validators';
import {
  createAssignmentController,
  evaluateSubmissionController,
  listAssignmentsController,
  listSubmissionsController,
  submitAssignmentController,
} from '../controllers/assignment.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { uploadMiddleware } from '../middlewares/upload.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.ASSIGNMENTS, ACTIONS.READ), listAssignmentsController);
router.post(
  '/',
  authorize(MODULES.ASSIGNMENTS, ACTIONS.CREATE),
  uploadMiddleware.single('file'),
  validate(assignmentSchema),
  createAssignmentController
);
router.post(
  '/:id/submit',
  authorize(MODULES.ASSIGNMENTS, ACTIONS.CREATE),
  uploadMiddleware.single('file'),
  submitAssignmentController
);
router.get('/:id/submissions', authorize(MODULES.ASSIGNMENTS, ACTIONS.READ), listSubmissionsController);
router.patch('/submissions/:subId/evaluate', authorize(MODULES.ASSIGNMENTS, ACTIONS.UPDATE), evaluateSubmissionController);

export default router;
