import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import {
  allocateHostelRoomController,
  applyPlacementController,
  createCertificateRequestController,
  createEventController,
  createHostelRoomController,
  createLibraryBookController,
  createPlacementController,
  createTransportRouteController,
  issueCertificateController,
  issueLibraryBookController,
  listCertificatesController,
  listEventsController,
  listHostelRoomsController,
  listLibraryBooksController,
  listPlacementsController,
  listTransportRoutesController,
  returnLibraryBookController,
} from '../controllers/campus.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();
router.use(authenticate);

// Events
router.get('/events', authorize(MODULES.EVENTS, ACTIONS.READ), listEventsController);
router.post('/events', authorize(MODULES.EVENTS, ACTIONS.CREATE), createEventController);

// Library
router.get('/library', authorize(MODULES.LIBRARY, ACTIONS.READ), listLibraryBooksController);
router.post('/library/books', authorize(MODULES.LIBRARY, ACTIONS.CREATE), createLibraryBookController);
router.post('/library/issue', authorize(MODULES.LIBRARY, ACTIONS.ASSIGN), issueLibraryBookController);
router.patch('/library/return/:id', authorize(MODULES.LIBRARY, ACTIONS.UPDATE), returnLibraryBookController);

// Hostel
router.get('/hostel', authorize(MODULES.HOSTEL, ACTIONS.READ), listHostelRoomsController);
router.post('/hostel', authorize(MODULES.HOSTEL, ACTIONS.CREATE), createHostelRoomController);
router.post('/hostel/:id/allocate', authorize(MODULES.HOSTEL, ACTIONS.ASSIGN), allocateHostelRoomController);

// Transport
router.get('/transport', authorize(MODULES.TRANSPORT, ACTIONS.READ), listTransportRoutesController);
router.post('/transport', authorize(MODULES.TRANSPORT, ACTIONS.CREATE), createTransportRouteController);

// Placement
router.get('/placements', authorize(MODULES.PLACEMENT, ACTIONS.READ), listPlacementsController);
router.post('/placements', authorize(MODULES.PLACEMENT, ACTIONS.CREATE), createPlacementController);
router.post('/placements/:id/apply', authorize(MODULES.PLACEMENT, ACTIONS.CREATE), applyPlacementController);

// Certificates
router.get('/certificates', authorize(MODULES.CERTIFICATES, ACTIONS.READ), listCertificatesController);
router.post('/certificates', authorize(MODULES.CERTIFICATES, ACTIONS.CREATE), createCertificateRequestController);
router.patch('/certificates/:id/issue', authorize(MODULES.CERTIFICATES, ACTIONS.APPROVE), issueCertificateController);

export default router;
