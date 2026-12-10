import { DAYS_OF_WEEK } from '@edunexus/constants';
import { Timetable } from '../../models/Timetable.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

const PERIOD_TIMES = [
  { periodNumber: 1, startTime: '09:00', endTime: '09:50' },
  { periodNumber: 2, startTime: '09:55', endTime: '10:45' },
  // 10:45 - 11:05 Morning Break
  { periodNumber: 3, startTime: '11:05', endTime: '11:55' },
  { periodNumber: 4, startTime: '12:00', endTime: '12:50' },
  // 12:50 - 01:40 Lunch Break
  { periodNumber: 5, startTime: '13:40', endTime: '14:30' },
  { periodNumber: 6, startTime: '14:35', endTime: '15:25' },
];

export async function seedTimetable(
  collegeId,
  academicYears,
  deptByCode,
  courseByDeptCode,
  sectionsByDeptCode,
  subjectsByDeptCode,
  staffByDeptCode
) {
  const { ayCurrent } = academicYears;
  const usedSectionSlots = new Set();
  const usedStaffSlots = new Set();
  const usedRoomSlots = new Set();
  const ops = [];

  for (let dIdx = 0; dIdx < DEPARTMENTS_CONFIG.length; dIdx++) {
    const cfg = DEPARTMENTS_CONFIG[dIdx];
    const dept = deptByCode.get(cfg.code);
    const course = courseByDeptCode.get(cfg.code);
    const sections = sectionsByDeptCode.get(cfg.code) || [];
    const subjects = (subjectsByDeptCode.get(cfg.code) || []).filter((s) => s.assignedStaffId);
    const staffList = staffByDeptCode.get(cfg.code) || [];

    for (let secIdx = 0; secIdx < sections.length; secIdx++) {
      const section = sections[secIdx];
      const baseRoomNum = 101 + secIdx;

      for (let dayIdx = 0; dayIdx < DAYS_OF_WEEK.length; dayIdx++) {
        const day = DAYS_OF_WEEK[dayIdx];
        const periodsForDay = day === 'Saturday' ? PERIOD_TIMES.slice(0, 3) : PERIOD_TIMES.slice(0, 5);

        for (let pIdx = 0; pIdx < periodsForDay.length; pIdx++) {
          const period = periodsForDay[pIdx];
          const secKey = `${section._id}-${day}-${period.periodNumber}`;
          if (usedSectionSlots.has(secKey)) continue;

          // Find a subject & staff member free in this slot
          let chosenSubject = null;
          let chosenStaffId = null;

          for (let offset = 0; offset < subjects.length; offset++) {
            const sub = subjects[(dayIdx + pIdx + secIdx + offset) % subjects.length];
            const candidateStaffId = String(sub.assignedStaffId || staffList[0]?._id);
            const staffKey = `${candidateStaffId}-${day}-${period.periodNumber}`;
            if (!usedStaffSlots.has(staffKey)) {
              chosenSubject = sub;
              chosenStaffId = candidateStaffId;
              break;
            }
          }

          if (!chosenSubject || !chosenStaffId) continue;

          const room =
            chosenSubject.type === 'practical'
              ? `${cfg.code}-LAB-${secIdx + 1}`
              : `${cfg.code}-${baseRoomNum}`;
          const roomKey = `${room}-${day}-${period.periodNumber}`;
          if (usedRoomSlots.has(roomKey)) continue;

          usedSectionSlots.add(secKey);
          usedStaffSlots.add(`${chosenStaffId}-${day}-${period.periodNumber}`);
          usedRoomSlots.add(roomKey);

          ops.push({
            updateOne: {
              filter: {
                academicYearId: ayCurrent._id,
                sectionId: section._id,
                dayOfWeek: day,
                periodNumber: period.periodNumber,
              },
              update: {
                $setOnInsert: {
                  collegeId,
                  academicYearId: ayCurrent._id,
                  departmentId: dept._id,
                  courseId: course._id,
                  semesterNumber: chosenSubject.semesterNumber,
                  sectionId: section._id,
                  dayOfWeek: day,
                  periodNumber: period.periodNumber,
                  startTime: period.startTime,
                  endTime: period.endTime,
                  subjectId: chosenSubject._id,
                  staffId: chosenStaffId,
                  room,
                },
              },
              upsert: true,
            },
          });
        }
      }
    }
  }

  if (ops.length) {
    await Timetable.bulkWrite(ops);
  }
  return { count: ops.length };
}
