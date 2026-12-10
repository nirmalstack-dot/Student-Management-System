import { Course } from '../../models/Course.model.js';
import { Semester } from '../../models/Semester.model.js';
import { Section } from '../../models/Section.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedCoursesAndSections(collegeId, deptByCode, academicYears) {
  const { ayPrev, ayCurrent } = academicYears;
  const courses = [];
  const courseByDeptCode = new Map();
  const semesterByDeptCode = new Map();
  const sectionsByDeptCode = new Map();

  for (const cfg of DEPARTMENTS_CONFIG) {
    const dept = deptByCode.get(cfg.code);
    const course = await Course.findOneAndUpdate(
      { collegeId, code: cfg.courseCode },
      {
        $setOnInsert: {
          collegeId,
          departmentId: dept._id,
          name: cfg.shortCourseName,
          code: cfg.courseCode,
          programType: cfg.programType,
          durationYears: cfg.durationYears,
          totalSemesters: cfg.totalSemesters,
          totalCredits: cfg.programType === 'PG' ? 96 : 160,
          description: cfg.description,
          status: 'active',
        },
      },
      { upsert: true, new: true }
    );
    courses.push(course);
    courseByDeptCode.set(cfg.code, course);

    const activeSemNumber = cfg.code === 'MBA' ? 2 : 3;

    // Seed previous academic year semester (completed) + current academic year semester (active)
    await Semester.findOneAndUpdate(
      { courseId: course._id, academicYearId: ayPrev._id, number: Math.max(1, activeSemNumber - 1) },
      {
        $setOnInsert: {
          collegeId,
          academicYearId: ayPrev._id,
          courseId: course._id,
          name: `Semester ${Math.max(1, activeSemNumber - 1)}`,
          number: Math.max(1, activeSemNumber - 1),
          startDate: ayPrev.startDate,
          endDate: ayPrev.endDate,
          status: 'completed',
        },
      },
      { upsert: true, new: true }
    );

    const currentSem = await Semester.findOneAndUpdate(
      { courseId: course._id, academicYearId: ayCurrent._id, number: activeSemNumber },
      {
        $setOnInsert: {
          collegeId,
          academicYearId: ayCurrent._id,
          courseId: course._id,
          name: `Semester ${activeSemNumber}`,
          number: activeSemNumber,
          startDate: ayCurrent.startDate,
          endDate: ayCurrent.endDate,
          status: 'active',
        },
      },
      { upsert: true, new: true }
    );
    semesterByDeptCode.set(cfg.code, currentSem);

    // Sections: A, B (and C for CSE/IT/ECE)
    const sectionSuffixes = ['CSE', 'IT', 'ECE'].includes(cfg.code) ? ['A', 'B', 'C'] : ['A', 'B'];
    const deptSections = [];
    for (const suffix of sectionSuffixes) {
      const secName = `${cfg.code}-${suffix}`;
      const sec = await Section.findOneAndUpdate(
        { semesterId: currentSem._id, name: secName },
        {
          $setOnInsert: {
            collegeId,
            departmentId: dept._id,
            courseId: course._id,
            semesterId: currentSem._id,
            academicYearId: ayCurrent._id,
            name: secName,
            capacity: 60,
          },
        },
        { upsert: true, new: true }
      );
      deptSections.push(sec);
    }
    sectionsByDeptCode.set(cfg.code, deptSections);
  }

  return { courses, courseByDeptCode, semesterByDeptCode, sectionsByDeptCode };
}
