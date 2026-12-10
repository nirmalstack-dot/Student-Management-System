import { Department } from '../../models/Department.model.js';
import { DEPARTMENTS_CONFIG } from './seedDataConfig.js';

export async function seedDepartments(collegeId) {
  const departments = [];
  const deptByCode = new Map();

  for (let i = 0; i < DEPARTMENTS_CONFIG.length; i++) {
    const cfg = DEPARTMENTS_CONFIG[i];
    const dept = await Department.findOneAndUpdate(
      { collegeId, code: cfg.code },
      {
        $setOnInsert: {
          collegeId,
          name: cfg.name,
          code: cfg.code,
          description: cfg.description,
          establishedYear: cfg.establishedYear,
          contactEmail: `${cfg.code.toLowerCase()}.office@edunexus.test`,
          contactPhone: `+91 80 4000 91${String(i + 1).padStart(2, '0')}`,
          status: 'active',
        },
      },
      { upsert: true, new: true }
    );
    departments.push(dept);
    deptByCode.set(cfg.code, dept);
  }

  return { departments, deptByCode };
}
