import { Router } from 'express';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
} from '@edunexus/validators';
import {
  changePasswordController,
  devAccountsController,
  forgotPasswordController,
  loginController,
  logoutController,
  meController,
  refreshController,
  resetPasswordController,
  revokeSessionController,
  sessionsController,
  updateProfileController,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Authenticate user and issue JWT + rotated refresh token
 *     tags: [Authentication]
 */
router.get('/dev-accounts', devAccountsController);
router.post('/login', validate(loginSchema), loginController);
router.post('/refresh', refreshController);
router.post('/forgot-password', validate(forgotPasswordSchema), forgotPasswordController);
router.post('/reset-password', validate(resetPasswordSchema), resetPasswordController);

router.use(authenticate);
router.post('/logout', logoutController);
router.get('/me', meController);
router.put('/profile', updateProfileController);
router.post('/change-password', validate(changePasswordSchema), changePasswordController);
router.get('/sessions', sessionsController);
router.delete('/sessions/:sessionId', revokeSessionController);

export default router;
