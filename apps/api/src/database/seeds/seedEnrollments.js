import { Enrollment } from '../../models/Enrollment.model.js';

export async function seedEnrollments(collegeId, allStudents, academicYears) {
  const { ayPrev, ayCurrent } = academicYears;
  const ops = [];

  for (const st of allStudents) {
    if (st.semesterNumber > 1) {
      ops.push({
        updateOne: {
          filter: {
            studentId: st._id,
            academicYearId: ayPrev._id,
            semesterNumber: st.semesterNumber - 1,
          },
          update: {
            $setOnInsert: {
              collegeId,
              studentId: st._id,
              academicYearId: ayPrev._id,
              departmentId: st.departmentId,
              courseId: st.courseId,
              semesterNumber: st.semesterNumber - 1,
              status: 'promoted',
            },
          },
          upsert: true,
        },
      });
    }

    ops.push({
      updateOne: {
        filter: {
          studentId: st._id,
          academicYearId: ayCurrent._id,
          semesterNumber: st.semesterNumber,
        },
        update: {
          $setOnInsert: {
            collegeId,
            studentId: st._id,
            academicYearId: ayCurrent._id,
            departmentId: st.departmentId,
            courseId: st.courseId,
            semesterId: st.semesterId,
            sectionId: st.sectionId,
            semesterNumber: st.semesterNumber,
            status: 'enrolled',
          },
        },
        upsert: true,
      },
    });
  }

  if (ops.length) {
    await Enrollment.bulkWrite(ops);
  }
  return { count: ops.length };
}
