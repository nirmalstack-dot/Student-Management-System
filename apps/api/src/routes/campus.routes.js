import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import {
  addTransportMaintenanceController,
  allocateHostelRoomController,
  applyPlacementController,
  assignTransportStudentController,
  createCertificateRequestController,
  createDigitalResourceController,
  createEventController,
  createHostelOutpassController,
  createHostelRoomController,
  createHostelVisitorController,
  createLibraryBookController,
  createPlacementController,
  createTransportRouteController,
  downloadCertificatePdfController,
  issueCertificateController,
  issueLibraryBookController,
  listCertificatesController,
  listEventsController,
  listHostelRoomsController,
  listLibraryBooksController,
  listPlacementsController,
  listTransportRoutesController,
  reserveLibraryBookController,
  returnLibraryBookController,
  reviewHostelOutpassController,
  updateTransportGpsController,
  upsertMessMenuController,
  verifyCertificateQrController,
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
router.post('/library/reserve', authorize(MODULES.LIBRARY, ACTIONS.CREATE), reserveLibraryBookController);
router.post('/library/digital', authorize(MODULES.LIBRARY, ACTIONS.CREATE), createDigitalResourceController);

// Hostel
router.get('/hostel', authorize(MODULES.HOSTEL, ACTIONS.READ), listHostelRoomsController);
router.post('/hostel', authorize(MODULES.HOSTEL, ACTIONS.CREATE), createHostelRoomController);
router.post('/hostel/:id/allocate', authorize(MODULES.HOSTEL, ACTIONS.ASSIGN), allocateHostelRoomController);
router.post('/hostel/outpass', authorize(MODULES.HOSTEL, ACTIONS.CREATE), createHostelOutpassController);
router.patch('/hostel/outpass/:id', authorize(MODULES.HOSTEL, ACTIONS.APPROVE), reviewHostelOutpassController);
router.post('/hostel/visitors', authorize(MODULES.HOSTEL, ACTIONS.CREATE), createHostelVisitorController);
router.post('/hostel/mess-menu', authorize(MODULES.HOSTEL, ACTIONS.CREATE), upsertMessMenuController);

// Transport
router.get('/transport', authorize(MODULES.TRANSPORT, ACTIONS.READ), listTransportRoutesController);
router.post('/transport', authorize(MODULES.TRANSPORT, ACTIONS.CREATE), createTransportRouteController);
router.patch('/transport/:id/gps', authorize(MODULES.TRANSPORT, ACTIONS.UPDATE), updateTransportGpsController);
router.post('/transport/:id/assign-student', authorize(MODULES.TRANSPORT, ACTIONS.ASSIGN), assignTransportStudentController);
router.post('/transport/:id/maintenance', authorize(MODULES.TRANSPORT, ACTIONS.CREATE), addTransportMaintenanceController);

// Placement
router.get('/placements', authorize(MODULES.PLACEMENT, ACTIONS.READ), listPlacementsController);
router.post('/placements', authorize(MODULES.PLACEMENT, ACTIONS.CREATE), createPlacementController);
router.post('/placements/:id/apply', authorize(MODULES.PLACEMENT, ACTIONS.CREATE), applyPlacementController);

// Certificates
router.get('/certificates', authorize(MODULES.CERTIFICATES, ACTIONS.READ), listCertificatesController);
router.post('/certificates', authorize(MODULES.CERTIFICATES, ACTIONS.CREATE), createCertificateRequestController);
router.patch('/certificates/:id/issue', authorize(MODULES.CERTIFICATES, ACTIONS.APPROVE), issueCertificateController);
router.get('/certificates/:id/pdf', authorize(MODULES.CERTIFICATES, ACTIONS.READ), downloadCertificatePdfController);
router.get('/certificates/verify/:certNumber', authorize(MODULES.CERTIFICATES, ACTIONS.READ), verifyCertificateQrController);

export default router;
