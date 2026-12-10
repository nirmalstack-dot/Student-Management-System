import { ROLES } from '@edunexus/constants';
import { User } from '../../models/User.model.js';
import { Staff } from '../../models/Staff.model.js';
import { Department } from '../../models/Department.model.js';
import { Section } from '../../models/Section.model.js';
import {
  DEPARTMENTS_CONFIG,
  FIRST_NAMES_FEMALE,
  FIRST_NAMES_MALE,
  LAST_NAMES,
} from './seedDataConfig.js';

const QUALIFICATIONS = [
  'Ph.D. (IISc Bengaluru)',
  'Ph.D. (IIT Madras)',
  'M.Tech (NIT Surathkal)',
  'M.Tech (IIIT Hyderabad)',
  'M.E. (Anna University)',
  'MBA / Ph.D. (IIM Kozhikode)',
];

const DESIGNATIONS = [
  'Associate Professor',
  'Assistant Professor (Senior Scale)',
  'Assistant Professor',
  'Assistant Professor',
  'Lecturer & Lab Coordinator',
];

export async function seedHodsAndStaff(collegeId, deptByCode, sectionsByDeptCode, roleMap, passwordHash) {
  const hodRole = roleMap.get(ROLES.HOD);
  const staffRole = roleMap.get(ROLES.STAFF);

  const hodStaffByDeptCode = new Map();
  const hodUserByDeptCode = new Map();
  const staffByDeptCode = new Map();
  const allStaff = [];
  let empCounter = 1;

  for (let dIdx = 0; dIdx < DEPARTMENTS_CONFIG.length; dIdx++) {
    const cfg = DEPARTMENTS_CONFIG[dIdx];
    const dept = deptByCode.get(cfg.code);
    const deptSections = sectionsByDeptCode.get(cfg.code) || [];
    const deptCodeLower = cfg.code.toLowerCase();

    // 1. Seed HOD User + Staff Profile
    const hodFirstName = dIdx % 2 === 0 ? FIRST_NAMES_FEMALE[dIdx] : FIRST_NAMES_MALE[dIdx];
    const hodLastName = LAST_NAMES[(dIdx * 3) % LAST_NAMES.length];
    const hodFullName = `Dr. ${hodFirstName} ${hodLastName}`;
    const hodEmail = `hod.${deptCodeLower}@edunexus.test`;

    const hodUser = await User.findOneAndUpdate(
      { email: hodEmail },
      {
        $setOnInsert: {
          name: hodFullName,
          email: hodEmail,
          passwordHash,
          phone: `+91 981000${String(dIdx + 1).padStart(4, '0')}`,
          avatarUrl: `https://placehold.co/120x120/635BFF/FFFFFF?text=${cfg.code}`,
          roleId: hodRole._id,
          roleKey: ROLES.HOD,
          collegeId,
          departmentId: dept._id,
          isActive: true,
          lastLoginAt: new Date(Date.now() - (dIdx + 1) * 3600 * 1000),
        },
      },
      { upsert: true, new: true }
    );

    const hodEmpCode = `EMP2026${String(empCounter++).padStart(4, '0')}`;
    const hodStaff = await Staff.findOneAndUpdate(
      { userId: hodUser._id },
      {
        $setOnInsert: {
          collegeId,
          userId: hodUser._id,
          employeeCode: hodEmpCode,
          name: hodFullName,
          email: hodEmail,
          phone: hodUser.phone,
          departmentId: dept._id,
          designation: `Professor & HOD (${cfg.code})`,
          qualification: cfg.code === 'MBA' ? 'Ph.D. Management (IIM Bangalore)' : `Ph.D. ${cfg.name}`,
          experienceYears: 14 + (dIdx % 6),
          specialization: cfg.description.slice(0, 60),
          joiningDate: new Date(2014 + (dIdx % 4), 6, 1),
          salary: 145000 + dIdx * 3500,
          maxWeeklyHours: 16,
          assignedSectionIds: deptSections.map((s) => s._id),
          status: 'active',
        },
      },
      { upsert: true, new: true }
    );

    hodUserByDeptCode.set(cfg.code, hodUser);
    hodStaffByDeptCode.set(cfg.code, hodStaff);
    allStaff.push(hodStaff);

    // 2. Seed 5 Regular Staff Members per Department (40 total)
    const deptStaffList = [];
    let coordinatorUserId = null;

    for (let sIdx = 0; sIdx < 5; sIdx++) {
      const idxGlobal = dIdx * 5 + sIdx;
      const isFemale = idxGlobal % 2 === 1;
      const fName = isFemale
        ? FIRST_NAMES_FEMALE[(idxGlobal + 3) % FIRST_NAMES_FEMALE.length]
        : FIRST_NAMES_MALE[(idxGlobal + 5) % FIRST_NAMES_MALE.length];
      const lName = LAST_NAMES[(idxGlobal * 7 + 2) % LAST_NAMES.length];
      const fullName = `${sIdx === 0 ? 'Dr.' : 'Prof.'} ${fName} ${lName}`;
      const email = `staff.${deptCodeLower}${String(sIdx + 1).padStart(2, '0')}@edunexus.test`;

      const staffUser = await User.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            name: fullName,
            email,
            passwordHash,
            phone: `+91 982000${String(idxGlobal + 1).padStart(4, '0')}`,
            avatarUrl: `https://placehold.co/120x120/8B5CF6/FFFFFF?text=${fName[0]}${lName[0]}`,
            roleId: staffRole._id,
            roleKey: ROLES.STAFF,
            collegeId,
            departmentId: dept._id,
            isActive: true,
            lastLoginAt: new Date(Date.now() - (sIdx + 2) * 3600 * 1000),
          },
        },
        { upsert: true, new: true }
      );

      if (sIdx === 0) coordinatorUserId = staffUser._id;

      const empCode = `EMP2026${String(empCounter++).padStart(4, '0')}`;
      const assignedSecs = deptSections.length
        ? [deptSections[sIdx % deptSections.length]._id]
        : [];

      const staffDoc = await Staff.findOneAndUpdate(
        { userId: staffUser._id },
        {
          $setOnInsert: {
            collegeId,
            userId: staffUser._id,
            employeeCode: empCode,
            name: fullName,
            email,
            phone: staffUser.phone,
            departmentId: dept._id,
            designation: DESIGNATIONS[sIdx],
            qualification: cfg.code === 'MBA' ? QUALIFICATIONS[5] : QUALIFICATIONS[idxGlobal % 5],
            experienceYears: 3 + ((idxGlobal * 2) % 11),
            specialization: cfg.subjects[sIdx % cfg.subjects.length].name,
            joiningDate: new Date(2018 + (sIdx % 6), (dIdx + 4) % 12, 10),
            salary: 75000 + (5 - sIdx) * 8000,
            maxWeeklyHours: 24,
            assignedSectionIds: assignedSecs,
            status: 'active',
          },
        },
        { upsert: true, new: true }
      );

      deptStaffList.push(staffDoc);
      allStaff.push(staffDoc);

      if (sIdx < deptSections.length) {
        await Section.findByIdAndUpdate(deptSections[sIdx]._id, {
          classAdvisorId: staffDoc._id,
        });
      }
    }

    staffByDeptCode.set(cfg.code, deptStaffList);

    // Link HOD and Department Coordinator on Department document
    await Department.findByIdAndUpdate(dept._id, {
      hodId: hodUser._id,
      coordinatorId: coordinatorUserId,
    });
  }

  return { hodUserByDeptCode, hodStaffByDeptCode, staffByDeptCode, allStaff };
}
