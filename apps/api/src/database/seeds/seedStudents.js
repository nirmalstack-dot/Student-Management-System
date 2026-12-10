import { ROLES } from '@edunexus/constants';
import { User } from '../../models/User.model.js';
import { Student } from '../../models/Student.model.js';
import { ParentProfile } from '../../models/ParentPortal.model.js';
import {
  CITIES,
  DEPARTMENTS_CONFIG,
  FIRST_NAMES_FEMALE,
  FIRST_NAMES_MALE,
  LAST_NAMES,
} from './seedDataConfig.js';

const BLOOD_GROUPS = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-'];

export async function seedStudentsAndParents(
  collegeId,
  deptByCode,
  courseByDeptCode,
  semesterByDeptCode,
  sectionsByDeptCode,
  academicYears,
  roleMap,
  passwordHash
) {
  const studentRole = roleMap.get(ROLES.STUDENT);
  const parentRole = roleMap.get(ROLES.PARENT);
  const { ayCurrent } = academicYears;

  const studentsByDeptCode = new Map();
  const allStudents = [];
  const parents = [];
  let admCounter = 1;

  for (let dIdx = 0; dIdx < DEPARTMENTS_CONFIG.length; dIdx++) {
    const cfg = DEPARTMENTS_CONFIG[dIdx];
    const dept = deptByCode.get(cfg.code);
    const course = courseByDeptCode.get(cfg.code);
    const semester = semesterByDeptCode.get(cfg.code);
    const deptSections = sectionsByDeptCode.get(cfg.code) || [];
    const deptLower = cfg.code.toLowerCase();
    const deptStudents = [];

    for (let stIdx = 0; stIdx < 15; stIdx++) {
      const globalIdx = dIdx * 15 + stIdx;
      const isFemale = globalIdx % 2 === 1;
      const firstName = isFemale
        ? FIRST_NAMES_FEMALE[(globalIdx + 1) % FIRST_NAMES_FEMALE.length]
        : FIRST_NAMES_MALE[(globalIdx + 2) % FIRST_NAMES_MALE.length];
      const lastName = LAST_NAMES[(globalIdx * 5 + 3) % LAST_NAMES.length];
      const fullName = `${firstName} ${lastName}`;
      const numStr = String(stIdx + 1).padStart(2, '0');
      const email = `student.${deptLower}${numStr}@edunexus.test`;
      const admissionNumber = `ADM2026${String(admCounter).padStart(4, '0')}`;
      const rollNumber = `26${cfg.code}${String(stIdx + 1).padStart(3, '0')}`;
      const registrationNumber = `REGENIT26${String(admCounter).padStart(4, '0')}`;
      admCounter++;

      const user = await User.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            name: fullName,
            email,
            passwordHash,
            phone: `+91 984000${String(globalIdx + 1).padStart(4, '0')}`,
            avatarUrl: `https://placehold.co/120x120/38BDF8/FFFFFF?text=${firstName[0]}${lastName[0]}`,
            roleId: studentRole._id,
            roleKey: ROLES.STUDENT,
            collegeId,
            departmentId: dept._id,
            isActive: true,
            lastLoginAt: new Date(Date.now() - ((globalIdx % 12) + 1) * 3600 * 1000),
          },
        },
        { upsert: true, new: true }
      );

      const cityObj = CITIES[globalIdx % CITIES.length];
      const section = deptSections.length ? deptSections[stIdx % deptSections.length] : null;
      const admissionMonth = globalIdx % 12;
      const admissionYear = admissionMonth > 10 ? 2025 : 2026;
      const admissionDate = new Date(admissionYear, admissionMonth, 5 + (stIdx % 20));

      const student = await Student.findOneAndUpdate(
        { userId: user._id },
        {
          $setOnInsert: {
            collegeId,
            userId: user._id,
            admissionNumber,
            rollNumber,
            registrationNumber,
            firstName,
            lastName,
            name: fullName,
            email,
            phone: user.phone,
            gender: isFemale ? 'female' : 'male',
            dateOfBirth: new Date(2004 + (globalIdx % 3), (globalIdx * 3) % 12, 10 + (stIdx % 15)),
            bloodGroup: BLOOD_GROUPS[globalIdx % BLOOD_GROUPS.length],
            emergencyContact: `+91 985000${String(globalIdx + 1).padStart(4, '0')}`,
            documentVerified: true,
            avatarUrl: user.avatarUrl,
            departmentId: dept._id,
            courseId: course._id,
            academicYearId: ayCurrent._id,
            semesterId: semester?._id || null,
            sectionId: section?._id || null,
            semesterNumber: semester?.number || 3,
            admissionDate,
            guardian: {
              name: `${FIRST_NAMES_MALE[(globalIdx + 4) % FIRST_NAMES_MALE.length]} ${lastName}`,
              relation: 'Father',
              phone: `+91 986000${String(globalIdx + 1).padStart(4, '0')}`,
              email: `parent.${deptLower}${numStr}@edunexus.test`,
              occupation: ['Software Architect', 'Civil Engineer', 'Business Owner', 'Physician', 'Professor'][globalIdx % 5],
            },
            address: {
              street: `${12 + stIdx} Lakeview Avenue`,
              city: cityObj.city,
              state: cityObj.state,
              postalCode: cityObj.postalCode,
              country: 'India',
            },
            status: 'active',
          },
        },
        { upsert: true, new: true }
      );

      deptStudents.push(student);
      allStudents.push(student);

      // Seed verified Parent Portal accounts for the first student of each department (and multi-child link on CSE01!)
      if (stIdx === 0) {
        const parentEmail = `parent.${deptLower}01@edunexus.test`;
        const parentUser = await User.findOneAndUpdate(
          { email: parentEmail },
          {
            $setOnInsert: {
              name: student.guardian.name,
              email: parentEmail,
              passwordHash,
              phone: student.guardian.phone,
              roleId: parentRole._id,
              roleKey: ROLES.PARENT,
              collegeId,
              isActive: true,
              lastLoginAt: new Date(Date.now() - 4 * 3600 * 1000),
            },
          },
          { upsert: true, new: true }
        );

        const linked = [
          {
            studentId: student._id,
            relationship: 'Father',
            verificationStatus: 'verified',
            verifiedAt: new Date(),
          },
        ];

        const parentDoc = await ParentProfile.findOneAndUpdate(
          { userId: parentUser._id },
          {
            $setOnInsert: {
              collegeId,
              userId: parentUser._id,
              name: parentUser.name,
              email: parentEmail,
              phone: parentUser.phone,
              linkedStudents: linked,
            },
          },
          { upsert: true, new: true }
        );
        parents.push(parentDoc);
      }
    }

    studentsByDeptCode.set(cfg.code, deptStudents);
  }

  // Also link student.cse02 as a second verified child to parent.cse01 to demonstrate multi-child Parent Portal!
  const cseStudents = studentsByDeptCode.get('CSE') || [];
  if (cseStudents.length >= 2 && parents[0]) {
    const pDoc = await ParentProfile.findById(parents[0]._id);
    if (pDoc && pDoc.linkedStudents.length < 2) {
      pDoc.linkedStudents.push({
        studentId: cseStudents[1]._id,
        relationship: 'Father',
        verificationStatus: 'verified',
        verifiedAt: new Date(),
      });
      await pDoc.save();
    }
  }

  return { studentsByDeptCode, allStudents, parents };
}
