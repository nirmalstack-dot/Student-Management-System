import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import {
  createOperationRecordController,
  getOperationsOverviewController,
  updateOperationActionController,
} from '../controllers/operations.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();
router.use(authenticate);

router.get('/overview', authorize(MODULES.CAMPUS_OPS, ACTIONS.READ), getOperationsOverviewController);
router.post('/:category', authorize(MODULES.CAMPUS_OPS, ACTIONS.CREATE), createOperationRecordController);
router.patch('/:category/:id', authorize(MODULES.CAMPUS_OPS, ACTIONS.UPDATE), updateOperationActionController);

export default router;
