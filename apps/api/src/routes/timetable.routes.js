import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { timetableSlotSchema } from '@edunexus/validators';
import {
  createTimetableSlotController,
  deleteTimetableSlotController,
  listTimetableController,
} from '../controllers/timetable.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.TIMETABLE, ACTIONS.READ), listTimetableController);
router.post('/', authorize(MODULES.TIMETABLE, ACTIONS.CREATE), validate(timetableSlotSchema), createTimetableSlotController);
router.delete('/:id', authorize(MODULES.TIMETABLE, ACTIONS.DELETE), deleteTimetableSlotController);

export default router;
