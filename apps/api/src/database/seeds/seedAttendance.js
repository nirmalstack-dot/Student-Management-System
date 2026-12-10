import crypto from 'crypto';
import QRCode from 'qrcode';
import { Attendance } from '../../models/Attendance.model.js';
import {
  AttendanceCorrection,
  BiometricLog,
  QrAttendanceSession,
} from '../../models/SmartAttendance.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedAttendance(
  collegeId,
  academicYears,
  subjectsByDeptCode,
  studentsByDeptCode,
  staffByDeptCode,
  hodUserByDeptCode,
  sectionsByDeptCode
) {
  const { ayCurrent } = academicYears;
  const ops = [];
  const today = new Date();
  const workingDates = [];

  // Collect last 35 non-Sunday dates
  for (let offset = 0; workingDates.length < 35; offset++) {
    const dt = new Date(today.getTime() - offset * 24 * 60 * 60 * 1000);
    if (dt.getDay() !== 0) {
      workingDates.push(dt);
    }
  }

  for (let dIdx = 0; dIdx < DEPARTMENTS_CONFIG.length; dIdx++) {
    const cfg = DEPARTMENTS_CONFIG[dIdx];
    const subjects = (subjectsByDeptCode.get(cfg.code) || []).slice(0, 3);
    const students = studentsByDeptCode.get(cfg.code) || [];
    const staffList = staffByDeptCode.get(cfg.code) || [];
    const hodUser = hodUserByDeptCode.get(cfg.code);

    for (let stIdx = 0; stIdx < students.length; stIdx++) {
      const student = students[stIdx];
      // Tiered distribution:
      // stIdx 0..1 -> <75% (shortage alert ~64%)
      // stIdx 2..4 -> 75% - 85% (~80%)
      // stIdx 5..14 -> >85% (~92%)
      const tier = stIdx < 2 ? 'low' : stIdx < 5 ? 'mid' : 'high';

      for (let dayIdx = 0; dayIdx < workingDates.length; dayIdx++) {
        const dt = workingDates[dayIdx];
        const dateKey = dt.toISOString().slice(0, 10);
        // Mark 1 subject per day rotating across top 3 subjects -> 35 records/student * 120 = 4,200 clean records
        const sub = subjects[dayIdx % subjects.length];
        if (!sub) continue;

        const seedVal = (dayIdx * 13 + stIdx * 7 + dIdx * 3) % 100;
        let status = 'present';

        if (tier === 'low') {
          if (seedVal < 30) status = 'absent';
          else if (seedVal < 36) status = 'late';
          else if (seedVal < 40) status = 'leave';
        } else if (tier === 'mid') {
          if (seedVal < 15) status = 'absent';
          else if (seedVal < 20) status = 'late';
          else if (seedVal < 24) status = 'on_duty';
        } else {
          if (seedVal < 5) status = 'absent';
          else if (seedVal < 8) status = 'late';
          else if (seedVal < 11) status = 'on_duty';
          else if (seedVal < 13) status = 'leave';
        }

        const staff = staffList[dayIdx % staffList.length];
        const auditHistory =
          dayIdx === 2 && stIdx === 0
            ? [
                {
                  previousStatus: 'absent',
                  newStatus: 'on_duty',
                  changedBy: hodUser._id,
                  changedByName: hodUser.name,
                  reason: 'Represented college at Inter-University Symposium',
                  changedAt: new Date(dt.getTime() + 3600 * 1000),
                },
              ]
            : [];

        ops.push({
          updateOne: {
            filter: {
              studentId: student._id,
              subjectId: sub._id,
              dateKey,
              periodNumber: 1,
            },
            update: {
              $setOnInsert: {
                collegeId,
                academicYearId: ayCurrent._id,
                departmentId: student.departmentId,
                courseId: student.courseId,
                semesterId: student.semesterId,
                sectionId: student.sectionId || sub._id,
                subjectId: sub._id,
                studentId: student._id,
                staffId: staff?._id || null,
                date: dt,
                dateKey,
                periodNumber: 1,
                status,
                approvalStatus: 'approved',
                markedBy: staff?.userId || hodUser._id,
                auditHistory,
              },
            },
            upsert: true,
          },
        });
      }
    }

    // Seed Smart Attendance QR session, Biometric log & Correction request for each department
    const sec = (sectionsByDeptCode.get(cfg.code) || [])[0];
    const sub0 = subjects[0];
    const stu0 = students[0];
    const staff0 = staffList[0];

    if (sec && sub0 && stu0 && staff0) {
      const token = `QR-${cfg.code}-2026`;
      const qrDataUrl = await QRCode.toDataURL(JSON.stringify({ token, subjectId: sub0._id }));
      await QrAttendanceSession.findOneAndUpdate(
        { token },
        {
          $setOnInsert: {
            collegeId,
            departmentId: stu0.departmentId,
            courseId: stu0.courseId,
            sectionId: sec._id,
            subjectId: sub0._id,
            staffId: staff0._id,
            periodNumber: 2,
            token,
            qrDataUrl,
            expiresAt: new Date(Date.now() + 2 * 3600 * 1000),
            lateAfterAt: new Date(Date.now() + 30 * 60 * 1000),
            markedStudentIds: [stu0._id],
            createdBy: staff0.userId,
          },
        },
        { upsert: true }
      );

      await BiometricLog.findOneAndUpdate(
        { collegeId, admissionNumber: stu0.admissionNumber, deviceId: `BIO-${cfg.code}-01` },
        {
          $setOnInsert: {
            collegeId,
            deviceId: `BIO-${cfg.code}-01`,
            deviceName: `${cfg.code} Block Biometric Terminal`,
            admissionNumber: stu0.admissionNumber,
            studentId: stu0._id,
            punchTime: new Date(),
            status: 'present',
            importedBy: hodUser._id,
          },
        },
        { upsert: true }
      );

      await AttendanceCorrection.findOneAndUpdate(
        {
          studentId: stu0._id,
          subjectId: sub0._id,
          dateKey: workingDates[1].toISOString().slice(0, 10),
        },
        {
          $setOnInsert: {
            collegeId,
            departmentId: stu0.departmentId,
            studentId: stu0._id,
            subjectId: sub0._id,
            dateKey: workingDates[1].toISOString().slice(0, 10),
            requestedStatus: 'on_duty',
            reason: 'Attended Smart India Hackathon screening round',
            status: dIdx % 2 === 0 ? 'pending' : 'approved',
            requestedBy: stu0.userId,
          },
        },
        { upsert: true }
      );
    }
  }

  // Batch write attendance cleanly in chunks of 1000
  for (let i = 0; i < ops.length; i += 1000) {
    await Attendance.bulkWrite(ops.slice(i, i + 1000));
  }

  return { attendanceCount: ops.length };
}
