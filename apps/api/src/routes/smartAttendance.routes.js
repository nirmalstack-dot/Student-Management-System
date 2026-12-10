import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { attendanceCorrectionSchema, qrAttendanceSessionSchema } from '@edunexus/validators';
import {
  createCorrectionController,
  createQrSessionController,
  importBiometricLogsController,
  listBiometricLogsController,
  listCorrectionsController,
  listQrSessionsController,
  qrCheckInController,
  reviewCorrectionController,
} from '../controllers/smartAttendance.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/qr-sessions', authorize(MODULES.SMART_ATTENDANCE, ACTIONS.READ), listQrSessionsController);
router.post('/qr-sessions', authorize(MODULES.SMART_ATTENDANCE, ACTIONS.CREATE), validate(qrAttendanceSessionSchema), createQrSessionController);
router.post('/qr-checkin', authorize(MODULES.SMART_ATTENDANCE, ACTIONS.CREATE), qrCheckInController);

router.get('/biometric-logs', authorize(MODULES.SMART_ATTENDANCE, ACTIONS.READ), listBiometricLogsController);
router.post('/biometric-import', authorize(MODULES.SMART_ATTENDANCE, ACTIONS.CREATE), importBiometricLogsController);

router.get('/corrections', authorize(MODULES.SMART_ATTENDANCE, ACTIONS.READ), listCorrectionsController);
router.post('/corrections', authorize(MODULES.SMART_ATTENDANCE, ACTIONS.CREATE), validate(attendanceCorrectionSchema), createCorrectionController);
router.patch('/corrections/:id', authorize(MODULES.SMART_ATTENDANCE, ACTIONS.APPROVE), reviewCorrectionController);

export default router;
