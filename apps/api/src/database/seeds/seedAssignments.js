import { Assignment } from '../../models/Assignment.model.js';
import { Submission } from '../../models/Submission.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedAssignments(
  collegeId,
  deptByCode,
  courseByDeptCode,
  sectionsByDeptCode,
  subjectsByDeptCode,
  staffByDeptCode,
  studentsByDeptCode
) {
  const assignments = [];
  const submissionOps = [];

  for (const cfg of DEPARTMENTS_CONFIG) {
    const dept = deptByCode.get(cfg.code);
    const course = courseByDeptCode.get(cfg.code);
    const sections = sectionsByDeptCode.get(cfg.code) || [];
    const subjects = subjectsByDeptCode.get(cfg.code) || [];
    const staffList = staffByDeptCode.get(cfg.code) || [];
    const students = studentsByDeptCode.get(cfg.code) || [];

    // 4 assignments per department = 32 total assignments
    for (let i = 0; i < 4; i++) {
      const subject = subjects[i % subjects.length];
      const section = sections[i % sections.length];
      const staff = staffList[i % staffList.length];
      if (!subject || !section || !staff) continue;

      const title = `${subject.code}: Module ${i + 1} Case Study & Implementation`;
      const dueDate = new Date(Date.now() + (i === 0 ? -3 : (i + 1) * 4) * 24 * 60 * 60 * 1000);

      let asg = await Assignment.findOne({
        collegeId,
        sectionId: section._id,
        subjectId: subject._id,
        title,
      });

      if (!asg) {
        asg = await Assignment.create({
          collegeId,
          departmentId: dept._id,
          courseId: course._id,
          sectionId: section._id,
          subjectId: subject._id,
          staffId: staff._id,
          title,
          description: `Complete the analytical problem set and technical documentation for ${subject.name}.`,
          dueDate,
          maxMarks: 20,
          status: 'active',
        });
      }
      assignments.push(asg);

      const secStudents = students.filter((st) => String(st.sectionId) === String(section._id));
      for (let stIdx = 0; stIdx < secStudents.length; stIdx++) {
        const st = secStudents[stIdx];
        // Leave ~25% pending so pending assignment queries & student portal show real pending work
        if ((stIdx + i) % 4 === 0) continue;

        const isEvaluated = (stIdx + i) % 3 === 0;
        const isLate = (stIdx + i) % 5 === 0 && !isEvaluated;
        const status = isEvaluated ? 'evaluated' : isLate ? 'late' : 'submitted';

        submissionOps.push({
          updateOne: {
            filter: { assignmentId: asg._id, studentId: st._id },
            update: {
              $setOnInsert: {
                collegeId,
                assignmentId: asg._id,
                studentId: st._id,
                content: `Completed ${subject.code} assignment submission by ${st.name}.`,
                fileName: `${st.admissionNumber}_${subject.code}_Asg${i + 1}.pdf`,
                submittedAt: new Date(Date.now() - (isLate ? 1 : 3) * 24 * 60 * 60 * 1000),
                marksObtained: isEvaluated ? 15 + (stIdx % 5) : null,
                feedback: isEvaluated ? 'Well-structured methodology and clear results.' : '',
                evaluatedAt: isEvaluated ? new Date() : null,
                status,
              },
            },
            upsert: true,
          },
        });
      }
    }
  }

  if (submissionOps.length) {
    await Submission.bulkWrite(submissionOps);
  }

  return { assignments, submissionsCount: submissionOps.length };
}
