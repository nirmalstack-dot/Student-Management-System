import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { portfolioSchema } from '@edunexus/validators';
import {
  getMyPortfolioController,
  upsertMyPortfolioController,
} from '../controllers/portfolio.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.PORTFOLIO, ACTIONS.READ), getMyPortfolioController);
router.put('/', authorize(MODULES.PORTFOLIO, ACTIONS.UPDATE), validate(portfolioSchema), upsertMyPortfolioController);

export default router;
