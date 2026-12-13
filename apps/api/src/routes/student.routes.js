import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { studentSchema } from '@edunexus/validators';
import {
  createStudentController,
  deleteStudentController,
  getStudentController,
  listStudentsController,
  promoteStudentController,
  transferOrAlumniStudentController,
  updateStudentController,
  uploadStudentDocumentController,
} from '../controllers/student.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { uploadMiddleware } from '../middlewares/upload.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize(MODULES.STUDENTS, ACTIONS.READ), listStudentsController);
router.post('/', authorize(MODULES.STUDENTS, ACTIONS.CREATE), validate(studentSchema), createStudentController);
router.get('/:id', authorize(MODULES.STUDENTS, ACTIONS.READ), getStudentController);
router.put('/:id', authorize(MODULES.STUDENTS, ACTIONS.UPDATE), validate(studentSchema.partial()), updateStudentController);
router.delete('/:id', authorize(MODULES.STUDENTS, ACTIONS.DELETE), deleteStudentController);
router.post('/:id/promote', authorize(MODULES.STUDENTS, ACTIONS.UPDATE), promoteStudentController);
router.post('/:id/transition', authorize(MODULES.STUDENTS, ACTIONS.UPDATE), transferOrAlumniStudentController);
router.post(
  '/:id/documents',
  authorize(MODULES.STUDENTS, ACTIONS.UPDATE),
  uploadMiddleware.single('file'),
  uploadStudentDocumentController
);

export default router;
