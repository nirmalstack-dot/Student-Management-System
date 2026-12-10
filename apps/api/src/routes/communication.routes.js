import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { announcementSchema, complaintSchema, leaveRequestSchema } from '@edunexus/validators';
import {
  createAnnouncementController,
  createComplaintController,
  createLeaveController,
  listAnnouncementsController,
  listComplaintsController,
  listLeavesController,
  listNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
  resolveComplaintController,
  reviewLeaveController,
} from '../controllers/communication.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

// Notifications
router.get('/notifications', listNotificationsController);
router.patch('/notifications/read-all', markAllNotificationsReadController);
router.patch('/notifications/:id/read', markNotificationReadController);

// Announcements
router.get('/announcements', authorize(MODULES.COMMUNICATION, ACTIONS.READ), listAnnouncementsController);
router.post('/announcements', authorize(MODULES.COMMUNICATION, ACTIONS.CREATE), validate(announcementSchema), createAnnouncementController);

// Leaves
router.get('/leaves', authorize(MODULES.LEAVES, ACTIONS.READ), listLeavesController);
router.post('/leaves', authorize(MODULES.LEAVES, ACTIONS.CREATE), validate(leaveRequestSchema), createLeaveController);
router.patch('/leaves/:id/review', authorize(MODULES.LEAVES, ACTIONS.APPROVE), reviewLeaveController);

// Complaints
router.get('/complaints', authorize(MODULES.COMPLAINTS, ACTIONS.READ), listComplaintsController);
router.post('/complaints', authorize(MODULES.COMPLAINTS, ACTIONS.CREATE), validate(complaintSchema), createComplaintController);
router.patch('/complaints/:id/resolve', authorize(MODULES.COMPLAINTS, ACTIONS.UPDATE), resolveComplaintController);

export default router;
