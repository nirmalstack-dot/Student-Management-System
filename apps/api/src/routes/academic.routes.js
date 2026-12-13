import { Router } from 'express';
import { ACTIONS, MODULES } from '@edunexus/constants';
import {
  academicYearSchema,
  courseSchema,
  departmentSchema,
  sectionSchema,
  semesterSchema,
  subjectSchema,
} from '@edunexus/validators';
import {
  assignSubjectStaffController,
  createAcademicYearController,
  createCourseController,
  createDepartmentController,
  createSectionController,
  createSemesterController,
  createSubjectController,
  deleteDepartmentController,
  listAcademicYearsController,
  listCoursesController,
  listDepartmentsController,
  listSectionsController,
  listSemestersController,
  listSubjectsController,
  updateAcademicYearController,
  updateCourseController,
  updateDepartmentController,
  updateSubjectController,
} from '../controllers/academic.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

// Academic Years
router.get('/years', listAcademicYearsController);
router.post('/years', authorize(MODULES.ACADEMICS, ACTIONS.CREATE), validate(academicYearSchema), createAcademicYearController);
router.put('/years/:id', authorize(MODULES.ACADEMICS, ACTIONS.UPDATE), updateAcademicYearController);

// Departments
router.get('/departments', authorize(MODULES.DEPARTMENTS, ACTIONS.READ), listDepartmentsController);
router.post('/departments', authorize(MODULES.DEPARTMENTS, ACTIONS.CREATE), validate(departmentSchema), createDepartmentController);
router.put('/departments/:id', authorize(MODULES.DEPARTMENTS, ACTIONS.UPDATE), validate(departmentSchema.partial()), updateDepartmentController);
router.delete('/departments/:id', authorize(MODULES.DEPARTMENTS, ACTIONS.DELETE), deleteDepartmentController);

// Courses
router.get('/courses', authorize(MODULES.ACADEMICS, ACTIONS.READ), listCoursesController);
router.post('/courses', authorize(MODULES.ACADEMICS, ACTIONS.CREATE), validate(courseSchema), createCourseController);
router.put('/courses/:id', authorize(MODULES.ACADEMICS, ACTIONS.UPDATE), validate(courseSchema.partial()), updateCourseController);

// Semesters
router.get('/semesters', authorize(MODULES.ACADEMICS, ACTIONS.READ), listSemestersController);
router.post('/semesters', authorize(MODULES.ACADEMICS, ACTIONS.CREATE), validate(semesterSchema), createSemesterController);

// Sections
router.get('/sections', authorize(MODULES.ACADEMICS, ACTIONS.READ), listSectionsController);
router.post('/sections', authorize(MODULES.ACADEMICS, ACTIONS.CREATE), validate(sectionSchema), createSectionController);

// Subjects
router.get('/subjects', authorize(MODULES.ACADEMICS, ACTIONS.READ), listSubjectsController);
router.post('/subjects', authorize(MODULES.ACADEMICS, ACTIONS.CREATE), validate(subjectSchema), createSubjectController);
router.put('/subjects/:id', authorize(MODULES.ACADEMICS, ACTIONS.UPDATE), validate(subjectSchema.partial()), updateSubjectController);
router.patch('/subjects/:id/assign-staff', authorize(MODULES.ACADEMICS, ACTIONS.ASSIGN), assignSubjectStaffController);

export default router;
