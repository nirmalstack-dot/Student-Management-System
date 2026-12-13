import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { staffSchema } from '@edunexus/validators';
import {
  assignStaffWorkloadController,
  createStaffController,
  deleteStaffController,
  getStaffController,
  listStaffController,
  updateStaffController,
} from '../controllers/staff.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.STAFF, ACTIONS.READ), listStaffController);
router.post('/', authorize(MODULES.STAFF, ACTIONS.CREATE), validate(staffSchema), createStaffController);
router.get('/:id', authorize(MODULES.STAFF, ACTIONS.READ), getStaffController);
router.put('/:id', authorize(MODULES.STAFF, ACTIONS.UPDATE), validate(staffSchema.partial()), updateStaffController);
router.delete('/:id', authorize(MODULES.STAFF, ACTIONS.DELETE), deleteStaffController);
router.post('/:id/allocate', authorize(MODULES.STAFF, ACTIONS.ASSIGN), assignStaffWorkloadController);

export default router;
