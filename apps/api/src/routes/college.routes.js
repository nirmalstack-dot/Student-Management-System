import { Router } from 'express';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { collegeSchema } from '@edunexus/validators';
import {
  createCollegeController,
  getCollegeController,
  listCollegesController,
  updateCollegeController,
} from '../controllers/college.controller.js';
import { authenticate, authorize, requireRoles } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.COLLEGES, ACTIONS.READ), listCollegesController);
router.get('/:id', authorize(MODULES.COLLEGES, ACTIONS.READ), getCollegeController);
router.post('/', requireRoles(ROLES.SUPER_ADMIN), validate(collegeSchema), createCollegeController);
router.put('/:id', requireRoles(ROLES.SUPER_ADMIN), validate(collegeSchema.partial()), updateCollegeController);

export default router;
