import { calculateGradeFromPercentage, calculateSGPA } from '@edunexus/shared';
import { MARKS_WORKFLOW_STATUS } from '@edunexus/constants';
import { Mark } from '../../models/Mark.model.js';
import { Result } from '../../models/Result.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedMarksAndResults(
  collegeId,
  academicYears,
  examsByDeptCode,
  subjectsByDeptCode,
  studentsByDeptCode,
  staffByDeptCode,
  hodUserByDeptCode,
  adminUserId
) {
  const { ayCurrent } = academicYears;
  const markOps = [];
  const resultOps = [];

  for (let dIdx = 0; dIdx < DEPARTMENTS_CONFIG.length; dIdx++) {
    const cfg = DEPARTMENTS_CONFIG[dIdx];
    const deptExams = examsByDeptCode.get(cfg.code) || {};
    const subjects = (subjectsByDeptCode.get(cfg.code) || []).slice(0, 4);
    const students = studentsByDeptCode.get(cfg.code) || [];
    const staffList = staffByDeptCode.get(cfg.code) || [];
    const hodUser = hodUserByDeptCode.get(cfg.code);

    const publishedExams = [deptExams.IA1, deptExams.IA2, deptExams.SEM].filter(Boolean);
    const modelExam = deptExams.MODEL;

    // 1. Seed Marks & Published Results for IA1, IA2, SEM
    for (const exam of publishedExams) {
      for (let stIdx = 0; stIdx < students.length; stIdx++) {
        const student = students[stIdx];
        const subjectResultsForSgpa = [];

        for (let sIdx = 0; sIdx < subjects.length; sIdx++) {
          const subject = subjects[sIdx];
          const staff = staffList[sIdx % staffList.length];

          // Deterministic realistic distribution:
          // stIdx 0..3: Distinction (80-95)
          // stIdx 4..9: First Class (62-78)
          // stIdx 10..12: Second Class (50-59)
          // stIdx 13: Fail (24-35)
          // stIdx 14: Absent in 1 subject, First class in others
          const isAbsent = stIdx === 14 && sIdx === 1;
          let internalMarks = 24;
          let externalMarks = 55;

          if (isAbsent) {
            internalMarks = 18;
            externalMarks = 0;
          } else if (stIdx <= 3) {
            internalMarks = 26 + ((stIdx + sIdx) % 5);
            externalMarks = 56 + ((stIdx * 3 + sIdx * 2) % 13);
          } else if (stIdx <= 9) {
            internalMarks = 20 + ((stIdx + sIdx) % 6);
            externalMarks = 42 + ((stIdx * 2 + sIdx * 3) % 14);
          } else if (stIdx <= 12) {
            internalMarks = 16 + ((stIdx + sIdx) % 4);
            externalMarks = 34 + ((stIdx + sIdx * 2) % 8);
          } else if (stIdx === 13) {
            internalMarks = 10 + (sIdx % 4);
            externalMarks = 16 + (sIdx % 6);
          } else {
            internalMarks = 21;
            externalMarks = 45;
          }

          const totalMarks = isAbsent ? 0 : internalMarks + externalMarks;
          const percentage = (totalMarks / 100) * 100;
          const passed = !isAbsent && totalMarks >= 40;
          const band = passed
            ? calculateGradeFromPercentage(percentage)
            : { grade: 'F', gradePoints: 0 };

          markOps.push({
            updateOne: {
              filter: { examinationId: exam._id, subjectId: subject._id, studentId: student._id },
              update: {
                $setOnInsert: {
                  collegeId,
                  examinationId: exam._id,
                  departmentId: student.departmentId,
                  courseId: student.courseId,
                  subjectId: subject._id,
                  studentId: student._id,
                  internalMarks,
                  externalMarks,
                  totalMarks,
                  maxMarks: 100,
                  passingMarks: 40,
                  isAbsent,
                  grade: band.grade,
                  gradePoints: band.gradePoints,
                  passed,
                  workflowStatus: MARKS_WORKFLOW_STATUS.PUBLISHED,
                  enteredBy: staff?.userId || adminUserId,
                  verifiedBy: hodUser._id,
                  verifiedAt: new Date(),
                  approvedBy: adminUserId,
                  approvedAt: new Date(),
                },
              },
              upsert: true,
            },
          });

          subjectResultsForSgpa.push({
            subjectId: subject._id,
            subjectCode: subject.code,
            subjectName: subject.name,
            credits: subject.credits,
            internalMarks,
            externalMarks,
            totalMarks,
            maxMarks: 100,
            passingMarks: 40,
            isAbsent,
          });
        }

        const sgpaEval = calculateSGPA(subjectResultsForSgpa);
        resultOps.push({
          updateOne: {
            filter: { examinationId: exam._id, studentId: student._id },
            update: {
              $setOnInsert: {
                collegeId,
                examinationId: exam._id,
                academicYearId: ayCurrent._id,
                departmentId: student.departmentId,
                courseId: student.courseId,
                semesterNumber: exam.semesterNumber,
                studentId: student._id,
                subjects: sgpaEval.subjects,
                totalCredits: sgpaEval.totalCredits,
                sgpa: sgpaEval.sgpa,
                cgpa: sgpaEval.sgpa,
                resultStatus: sgpaEval.resultStatus,
                isPublished: true,
                publishedBy: adminUserId,
                publishedAt: new Date(),
              },
            },
            upsert: true,
          },
        });
      }
    }

    // 2. Seed Pending HOD Verification Marks for Model Exam (first 5 students per department)
    if (modelExam) {
      for (let stIdx = 0; stIdx < Math.min(5, students.length); stIdx++) {
        const student = students[stIdx];
        const subject = subjects[0];
        const staff = staffList[0];
        const internalMarks = 22 + stIdx;
        const externalMarks = 48 + stIdx * 2;
        const totalMarks = internalMarks + externalMarks;
        const band = calculateGradeFromPercentage(totalMarks);

        markOps.push({
          updateOne: {
            filter: { examinationId: modelExam._id, subjectId: subject._id, studentId: student._id },
            update: {
              $setOnInsert: {
                collegeId,
                examinationId: modelExam._id,
                departmentId: student.departmentId,
                courseId: student.courseId,
                subjectId: subject._id,
                studentId: student._id,
                internalMarks,
                externalMarks,
                totalMarks,
                maxMarks: 100,
                passingMarks: 40,
                isAbsent: false,
                grade: band.grade,
                gradePoints: band.gradePoints,
                passed: true,
                workflowStatus: MARKS_WORKFLOW_STATUS.SUBMITTED,
                enteredBy: staff?.userId || adminUserId,
              },
            },
            upsert: true,
          },
        });
      }
    }
  }

  for (let i = 0; i < markOps.length; i += 1000) {
    await Mark.bulkWrite(markOps.slice(i, i + 1000));
  }
  for (let i = 0; i < resultOps.length; i += 1000) {
    await Result.bulkWrite(resultOps.slice(i, i + 1000));
  }

  return { marksCount: markOps.length, resultsCount: resultOps.length };
}
