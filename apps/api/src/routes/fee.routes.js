import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { feeStructureSchema, paymentSchema } from '@edunexus/validators';
import {
  createFeeStructureController,
  createPaymentController,
  deleteFeeStructureController,
  listFeeStructuresController,
  listPaymentsController,
  updateFeeStructureController,
} from '../controllers/fee.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/structures', authorize(MODULES.FEES, ACTIONS.READ), listFeeStructuresController);
router.post('/structures', authorize(MODULES.FEES, ACTIONS.CREATE), validate(feeStructureSchema), createFeeStructureController);
router.put('/structures/:id', authorize(MODULES.FEES, ACTIONS.UPDATE), validate(feeStructureSchema.partial()), updateFeeStructureController);
router.delete('/structures/:id', authorize(MODULES.FEES, ACTIONS.DELETE), deleteFeeStructureController);

router.get('/payments', authorize(MODULES.PAYMENTS, ACTIONS.READ), listPaymentsController);
router.post('/payments', authorize(MODULES.PAYMENTS, ACTIONS.CREATE), validate(paymentSchema), createPaymentController);

export default router;
