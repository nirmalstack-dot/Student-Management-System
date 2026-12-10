import { Subject } from '../../models/Subject.model.js';
import { Staff } from '../../models/Staff.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedSubjects(collegeId, deptByCode, courseByDeptCode, staffByDeptCode, hodStaffByDeptCode) {
  const subjectsByDeptCode = new Map();
  const allSubjects = [];

  for (const cfg of DEPARTMENTS_CONFIG) {
    const dept = deptByCode.get(cfg.code);
    const course = courseByDeptCode.get(cfg.code);
    const deptStaff = staffByDeptCode.get(cfg.code) || [];
    const hodStaff = hodStaffByDeptCode.get(cfg.code);
    const deptSubjects = [];

    for (let i = 0; i < cfg.subjects.length; i++) {
      const subCfg = cfg.subjects[i];
      // Assign first 5 subjects to the 5 department staff, and 6th to HOD or staff[0]
      const assignedStaff = deptStaff[i] || hodStaff || deptStaff[0];

      const subject = await Subject.findOneAndUpdate(
        { collegeId, code: subCfg.code },
        {
          $setOnInsert: {
            collegeId,
            departmentId: dept._id,
            courseId: course._id,
            name: subCfg.name,
            code: subCfg.code,
            semesterNumber: subCfg.sem,
            credits: subCfg.credits,
            type: subCfg.type,
            maxInternalMarks: 30,
            maxExternalMarks: 70,
            passingMarks: 40,
            assignedStaffId: assignedStaff?._id || null,
          },
        },
        { upsert: true, new: true }
      );

      if (assignedStaff) {
        await Staff.findByIdAndUpdate(assignedStaff._id, {
          $addToSet: { assignedSubjectIds: subject._id },
        });
      }

      deptSubjects.push(subject);
      allSubjects.push(subject);
    }

    subjectsByDeptCode.set(cfg.code, deptSubjects);
  }

  return { subjectsByDeptCode, allSubjects };
}
