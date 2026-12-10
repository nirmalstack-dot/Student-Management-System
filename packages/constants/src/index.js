export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  SUB_ADMIN: 'sub_admin',
  HOD: 'hod',
  STAFF: 'staff',
  STUDENT: 'student',
  PARENT: 'parent',
};

export const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.ADMIN]: 'Admin',
  [ROLES.SUB_ADMIN]: 'Sub Admin',
  [ROLES.HOD]: 'HOD',
  [ROLES.STAFF]: 'Staff',
  [ROLES.STUDENT]: 'Student',
  [ROLES.PARENT]: 'Parent',
};

export const ROLE_HIERARCHY = {
  [ROLES.SUPER_ADMIN]: 100,
  [ROLES.ADMIN]: 80,
  [ROLES.SUB_ADMIN]: 60,
  [ROLES.HOD]: 50,
  [ROLES.STAFF]: 30,
  [ROLES.STUDENT]: 10,
  [ROLES.PARENT]: 10,
};

export const ACTIONS = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  APPROVE: 'approve',
  REJECT: 'reject',
  EXPORT: 'export',
  ASSIGN: 'assign',
};

export const SCOPES = {
  GLOBAL: 'global',
  COLLEGE: 'college',
  DEPARTMENT: 'department',
  ASSIGNED_CLASS: 'assigned_class',
  OWN: 'own',
};

export const MODULES = {
  DASHBOARD: 'dashboard',
  COLLEGES: 'colleges',
  USERS: 'users',
  ROLES: 'roles',
  PERMISSIONS: 'permissions',
  DEPARTMENTS: 'departments',
  ACADEMICS: 'academics',
  STUDENTS: 'students',
  STAFF: 'staff',
  ATTENDANCE: 'attendance',
  EXAMINATIONS: 'examinations',
  MARKS: 'marks',
  RESULTS: 'results',
  FEES: 'fees',
  PAYMENTS: 'payments',
  TIMETABLE: 'timetable',
  ASSIGNMENTS: 'assignments',
  COMMUNICATION: 'communication',
  LEAVES: 'leaves',
  COMPLAINTS: 'complaints',
  REPORTS: 'reports',
  LIBRARY: 'library',
  HOSTEL: 'hostel',
  TRANSPORT: 'transport',
  PLACEMENT: 'placement',
  CERTIFICATES: 'certificates',
  EVENTS: 'events',
  AUDIT_LOGS: 'audit_logs',
  SETTINGS: 'settings',
  ADMISSIONS: 'admissions',
  SMART_ATTENDANCE: 'smart_attendance',
  AI_INSIGHTS: 'ai_insights',
  PARENT_PORTAL: 'parent_portal',
  ONLINE_EXAMS: 'online_exams',
  GRIEVANCES: 'grievances',
  PORTFOLIO: 'portfolio',
  CAMPUS_OPS: 'campus_ops',
  SAAS: 'saas',
  AI_ASSISTANT: 'ai_assistant',
};

export const ADMISSION_STAGES = {
  ENQUIRY: 'enquiry',
  APPLIED: 'applied',
  DOC_VERIFICATION: 'doc_verification',
  MERIT_LISTED: 'merit_listed',
  APPROVED: 'approved',
  CONFIRMED: 'confirmed',
  REJECTED: 'rejected',
};

export const ATTENDANCE_STATUS = {
  PRESENT: 'present',
  ABSENT: 'absent',
  LATE: 'late',
  ON_DUTY: 'on_duty',
  LEAVE: 'leave',
};

export const EXAM_TYPES = {
  INTERNAL: 'internal',
  MID_SEMESTER: 'mid_semester',
  SEMESTER: 'semester',
  PRACTICAL: 'practical',
  VIVA: 'viva',
};

export const MARKS_WORKFLOW_STATUS = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  HOD_VERIFIED: 'hod_verified',
  APPROVED: 'approved',
  PUBLISHED: 'published',
  CORRECTION_REQUESTED: 'correction_requested',
  REJECTED: 'rejected',
};

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  PARTIAL: 'partial',
  PAID: 'paid',
  OVERDUE: 'overdue',
  REFUNDED: 'refunded',
};

export const PAYMENT_METHODS = {
  ONLINE: 'online',
  UPI: 'upi',
  CARD: 'card',
  BANK_TRANSFER: 'bank_transfer',
  CASH: 'cash',
  CHEQUE: 'cheque',
};

export const LEAVE_STATUS = {
  PENDING: 'pending',
  HOD_APPROVED: 'hod_approved',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
};

export const COMPLAINT_STATUS = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
  REJECTED: 'rejected',
};

export const STUDENT_STATUS = {
  ACTIVE: 'active',
  PROMOTED: 'promoted',
  TRANSFERRED: 'transferred',
  ALUMNI: 'alumni',
  SUSPENDED: 'suspended',
  DROPPED: 'dropped',
};

export const DEFAULT_GRADE_SCALE = [
  { grade: 'O', minPercentage: 90, maxPercentage: 100, gradePoints: 10, description: 'Outstanding' },
  { grade: 'A+', minPercentage: 80, maxPercentage: 89.99, gradePoints: 9, description: 'Excellent' },
  { grade: 'A', minPercentage: 70, maxPercentage: 79.99, gradePoints: 8, description: 'Very Good' },
  { grade: 'B+', minPercentage: 60, maxPercentage: 69.99, gradePoints: 7, description: 'Good' },
  { grade: 'B', minPercentage: 50, maxPercentage: 59.99, gradePoints: 6, description: 'Above Average' },
  { grade: 'C', minPercentage: 40, maxPercentage: 49.99, gradePoints: 5, description: 'Average' },
  { grade: 'F', minPercentage: 0, maxPercentage: 39.99, gradePoints: 0, description: 'Fail' },
];

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const THEME_COLORS = {
  PRIMARY: '#635BFF',
  SECONDARY: '#8B5CF6',
  DARK_BG: '#0B1020',
  SUCCESS: '#22C55E',
  WARNING: '#F59E0B',
  DANGER: '#EF4444',
};

export * from './themePresets.js';
