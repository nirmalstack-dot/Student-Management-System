import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { onlineExamSchema, questionBankSchema } from '@edunexus/validators';
import {
  autoSaveAttemptController,
  createOnlineExamController,
  createQuestionController,
  evaluateAttemptController,
  listExamAttemptsController,
  listOnlineExamsController,
  listQuestionsController,
  startExamAttemptController,
  submitExamAttemptController,
} from '../controllers/onlineExam.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/questions', authorize(MODULES.ONLINE_EXAMS, ACTIONS.READ), listQuestionsController);
router.post('/questions', authorize(MODULES.ONLINE_EXAMS, ACTIONS.CREATE), validate(questionBankSchema), createQuestionController);

router.get('/', authorize(MODULES.ONLINE_EXAMS, ACTIONS.READ), listOnlineExamsController);
router.post('/', authorize(MODULES.ONLINE_EXAMS, ACTIONS.CREATE), validate(onlineExamSchema), createOnlineExamController);
router.post('/:id/start', authorize(MODULES.ONLINE_EXAMS, ACTIONS.CREATE), startExamAttemptController);
router.get('/:id/attempts', authorize(MODULES.ONLINE_EXAMS, ACTIONS.UPDATE), listExamAttemptsController);

router.put('/attempts/:attemptId/autosave', authorize(MODULES.ONLINE_EXAMS, ACTIONS.CREATE), autoSaveAttemptController);
router.post('/attempts/:attemptId/submit', authorize(MODULES.ONLINE_EXAMS, ACTIONS.CREATE), submitExamAttemptController);
router.patch('/attempts/:attemptId/evaluate', authorize(MODULES.ONLINE_EXAMS, ACTIONS.UPDATE), evaluateAttemptController);

export default router;
