import { Examination } from '../../models/Examination.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedExaminations(
  collegeId,
  academicYears,
  deptByCode,
  courseByDeptCode,
  semesterByDeptCode,
  subjectsByDeptCode,
  adminUserId
) {
  const { ayCurrent } = academicYears;
  const examsByDeptCode = new Map();
  const allExams = [];

  for (const cfg of DEPARTMENTS_CONFIG) {
    const dept = deptByCode.get(cfg.code);
    const course = courseByDeptCode.get(cfg.code);
    const semester = semesterByDeptCode.get(cfg.code);
    const subjects = (subjectsByDeptCode.get(cfg.code) || []).slice(0, 4);

    const examDefs = [
      {
        suffix: 'IA1',
        name: `${cfg.code} Internal Assessment 1`,
        type: 'internal',
        startOffsetDays: -60,
        status: 'published',
      },
      {
        suffix: 'IA2',
        name: `${cfg.code} Internal Assessment 2`,
        type: 'internal',
        startOffsetDays: -30,
        status: 'published',
      },
      {
        suffix: 'MODEL',
        name: `${cfg.code} Model Examination`,
        type: 'mid_semester',
        startOffsetDays: -10,
        status: 'completed',
      },
      {
        suffix: 'SEM',
        name: `${cfg.code} Semester Examination`,
        type: 'semester',
        startOffsetDays: 14,
        status: 'published',
      },
    ];

    const deptExams = {};
    for (const def of examDefs) {
      const code = `${cfg.code}-2026-${def.suffix}`;
      const startDate = new Date(Date.now() + def.startOffsetDays * 24 * 60 * 60 * 1000);
      const endDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);

      const schedules = subjects.map((sub, idx) => ({
        subjectId: sub._id,
        examDate: new Date(startDate.getTime() + idx * 2 * 24 * 60 * 60 * 1000),
        startTime: '09:30 AM',
        endTime: '12:30 PM',
        room: `${cfg.code}-HALL-${idx + 1}`,
        maxMarks: 100,
        passingMarks: 40,
      }));

      const exam = await Examination.findOneAndUpdate(
        { collegeId, code },
        {
          $setOnInsert: {
            collegeId,
            academicYearId: ayCurrent._id,
            departmentId: dept._id,
            courseId: course._id,
            semesterId: semester?._id || null,
            semesterNumber: semester?.number || 3,
            name: def.name,
            code,
            type: def.type,
            startDate,
            endDate,
            schedules,
            status: def.status,
            createdBy: adminUserId,
          },
        },
        { upsert: true, new: true }
      );
      deptExams[def.suffix] = exam;
      allExams.push(exam);
    }

    examsByDeptCode.set(cfg.code, deptExams);
  }

  return { examsByDeptCode, allExams };
}
