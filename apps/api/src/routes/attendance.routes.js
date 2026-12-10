import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { bulkAttendanceSchema } from '@edunexus/validators';
import {
  approveAttendanceController,
  attendanceSummaryController,
  bulkMarkAttendanceController,
  listAttendanceController,
  updateAttendanceController,
} from '../controllers/attendance.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.ATTENDANCE, ACTIONS.READ), listAttendanceController);
router.get('/summary', authorize(MODULES.ATTENDANCE, ACTIONS.READ), attendanceSummaryController);
router.post('/bulk', authorize(MODULES.ATTENDANCE, ACTIONS.CREATE), validate(bulkAttendanceSchema), bulkMarkAttendanceController);
router.patch('/approve', authorize(MODULES.ATTENDANCE, ACTIONS.APPROVE), approveAttendanceController);
router.put('/:id', authorize(MODULES.ATTENDANCE, ACTIONS.UPDATE), updateAttendanceController);

export default router;
