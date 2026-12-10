import { DEFAULT_GRADE_SCALE } from '@edunexus/constants';
import { College } from '../../models/College.model.js';
import { AcademicYear } from '../../models/AcademicYear.model.js';
import { CampusBranch } from '../../models/Saas.model.js';

export async function seedCollege(superAdminId) {
  const college = await College.findOneAndUpdate(
    { code: 'ENIT' },
    {
      $setOnInsert: {
        name: 'EduNexus Institute of Technology',
        code: 'ENIT',
        email: 'admissions@edunexus.test',
        phone: '+91 80 4000 9000',
        address: '101 Innovation Campus, Electronic City Phase II',
        city: 'Bengaluru',
        state: 'Karnataka',
        website: 'https://edunexus.test',
        establishedYear: 2008,
        logoUrl: 'https://placehold.co/240x240/635BFF/FFFFFF?text=ENIT',
        status: 'active',
        settings: {
          attendanceShortageThreshold: 75,
          passingPercentage: 40,
          lateFeePerDay: 50,
          gradeScale: DEFAULT_GRADE_SCALE,
          workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
          holidays: [
            { name: 'Republic Day', date: '2026-01-26' },
            { name: 'Independence Day', date: '2026-08-15' },
            { name: 'Gandhi Jayanti', date: '2026-10-02' },
            { name: 'Winter Academic Break', date: '2026-12-25' },
          ],
        },
        createdBy: superAdminId,
      },
    },
    { upsert: true, new: true }
  );

  const ayPrev = await AcademicYear.findOneAndUpdate(
    { collegeId: college._id, name: '2025-2026' },
    {
      $setOnInsert: {
        collegeId: college._id,
        name: '2025-2026',
        startDate: new Date('2025-06-01'),
        endDate: new Date('2026-05-31'),
        isCurrent: false,
        status: 'completed',
      },
    },
    { upsert: true, new: true }
  );

  const ayCurrent = await AcademicYear.findOneAndUpdate(
    { collegeId: college._id, name: '2026-2027' },
    {
      $setOnInsert: {
        collegeId: college._id,
        name: '2026-2027',
        startDate: new Date('2026-06-01'),
        endDate: new Date('2027-05-31'),
        isCurrent: true,
        status: 'active',
      },
    },
    { upsert: true, new: true }
  );

  await CampusBranch.findOneAndUpdate(
    { collegeId: college._id, code: 'EC-MAIN' },
    {
      $setOnInsert: {
        collegeId: college._id,
        name: 'Electronic City Main Campus',
        code: 'EC-MAIN',
        city: 'Bengaluru',
        address: '101 Innovation Campus, Electronic City Phase II',
        isMainCampus: true,
        status: 'active',
      },
    },
    { upsert: true, new: true }
  );

  await CampusBranch.findOneAndUpdate(
    { collegeId: college._id, code: 'WF-TECH' },
    {
      $setOnInsert: {
        collegeId: college._id,
        name: 'Whitefield Research & Management Campus',
        code: 'WF-TECH',
        city: 'Bengaluru',
        address: '45 ITPL Corridor, Whitefield',
        isMainCampus: false,
        status: 'active',
      },
    },
    { upsert: true, new: true }
  );

  return { college, academicYears: { ayPrev, ayCurrent } };
}
