import { connectDB, disconnectDB } from '../config/db.js';
import { ensureDefaultRbacSeed } from '../services/rbac.service.js';

// Import all models so Mongoose ensures indexes
import '../models/College.model.js';
import '../models/User.model.js';
import '../models/Role.model.js';
import '../models/Permission.model.js';
import '../models/RolePermission.model.js';
import '../models/AuditLog.model.js';
import '../models/Department.model.js';
import '../models/AcademicYear.model.js';
import '../models/Course.model.js';
import '../models/Semester.model.js';
import '../models/Section.model.js';
import '../models/Subject.model.js';
import '../models/Enrollment.model.js';
import '../models/Student.model.js';
import '../models/Staff.model.js';
import '../models/Document.model.js';
import '../models/Attendance.model.js';
import '../models/Examination.model.js';
import '../models/Mark.model.js';
import '../models/Result.model.js';
import '../models/FeeStructure.model.js';
import '../models/Payment.model.js';
import '../models/Timetable.model.js';
import '../models/Assignment.model.js';
import '../models/Submission.model.js';
import '../models/Communication.model.js';
import '../models/LeaveAndComplaint.model.js';
import '../models/CampusService.model.js';

async function initDb() {
  await connectDB();
  await ensureDefaultRbacSeed();
  console.log('[DB] Default RBAC roles, permissions, and indexes initialized.');
  await disconnectDB();
}

initDb().catch((err) => {
  console.error('[DB] Initialization failed:', err);
  process.exit(1);
});
