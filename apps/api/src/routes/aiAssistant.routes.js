import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { runRbacAiQuery } from '../services/aiAssistant.service.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

const router = Router();
router.use(authenticate);

router.post(
  '/query',
  authorize(MODULES.AI_ASSISTANT, ACTIONS.READ),
  asyncHandler(async (req, res) => {
    const result = await runRbacAiQuery(req.user, req.body.prompt || '', req);
    sendResponse(res, { message: 'AI response generated', data: result });
  })
);

export default router;
