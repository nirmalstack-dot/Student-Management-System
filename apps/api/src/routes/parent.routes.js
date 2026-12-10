import { Router } from 'express';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { parentLinkSchema, parentMeetingSchema } from '@edunexus/validators';
import {
  createParentMeetingController,
  getChildOverviewController,
  linkParentToStudentController,
  listParentLinksAndChildrenController,
  listParentMeetingsController,
  listParentMessagesController,
  sendParentMessageController,
  updateParentMeetingController,
  verifyParentLinkController,
} from '../controllers/parent.controller.js';
import { authenticate, authorize, requireRoles } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/children', authorize(MODULES.PARENT_PORTAL, ACTIONS.READ), listParentLinksAndChildrenController);
router.get('/children/:studentId/overview', authorize(MODULES.PARENT_PORTAL, ACTIONS.READ), getChildOverviewController);
router.post(
  '/links',
  requireRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SUB_ADMIN),
  validate(parentLinkSchema),
  linkParentToStudentController
);
router.patch(
  '/links/:profileId/:studentId',
  requireRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  verifyParentLinkController
);

router.get('/meetings', authorize(MODULES.PARENT_PORTAL, ACTIONS.READ), listParentMeetingsController);
router.post('/meetings', authorize(MODULES.PARENT_PORTAL, ACTIONS.CREATE), validate(parentMeetingSchema), createParentMeetingController);
router.patch('/meetings/:id', authorize(MODULES.PARENT_PORTAL, ACTIONS.APPROVE), updateParentMeetingController);

router.get('/messages', authorize(MODULES.PARENT_PORTAL, ACTIONS.READ), listParentMessagesController);
router.post('/messages', authorize(MODULES.PARENT_PORTAL, ACTIONS.CREATE), sendParentMessageController);

export default router;
