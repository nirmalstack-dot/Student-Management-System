import { z } from 'zod';

export const objectIdRegex = /^[0-9a-fA-F]{24}$/;
export const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid ID format');

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  phone: z.string().trim().min(7).max(20).optional().or(z.literal('')),
  roleId: objectIdSchema.optional(),
  roleKey: z.string().optional(),
  collegeId: objectIdSchema.optional().nullable(),
  departmentId: objectIdSchema.optional().nullable(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must include an uppercase letter')
    .regex(/[a-z]/, 'Must include a lowercase letter')
    .regex(/[0-9]/, 'Must include a number'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must include an uppercase letter')
    .regex(/[0-9]/, 'Must include a number'),
});

export const collegeSchema = z.object({
  name: z.string().trim().min(2, 'College name is required').max(150),
  code: z.string().trim().min(2, 'College code is required').max(20).toUpperCase(),
  email: z.string().trim().email('Valid email required'),
  phone: z.string().trim().min(7).max(20),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  website: z.string().trim().url('Valid URL required').optional().or(z.literal('')),
  establishedYear: z.coerce.number().int().min(1800).max(2100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const roleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  key: z.string().trim().min(2).max(50).toLowerCase(),
  description: z.string().trim().max(300).optional().default(''),
  scope: z.enum(['global', 'college', 'department', 'assigned_class', 'own']),
  isSystem: z.boolean().optional(),
  permissions: z.array(objectIdSchema).optional(),
});

export const departmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name is required').max(120),
  code: z.string().trim().min(2, 'Code is required').max(20).toUpperCase(),
  description: z.string().trim().max(500).optional().default(''),
  hodId: objectIdSchema.optional().nullable().or(z.literal('')),
  collegeId: objectIdSchema.optional().nullable(),
  establishedYear: z.coerce.number().int().min(1900).max(2100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const academicYearSchema = z.object({
  name: z.string().trim().min(4, 'Academic year name is required (e.g. 2026-2027)').max(30),
  startDate: z.string().min(1, 'Start date required'),
  endDate: z.string().min(1, 'End date required'),
  isCurrent: z.boolean().optional().default(false),
  status: z.enum(['upcoming', 'active', 'completed', 'archived']).optional(),
});

export const courseSchema = z.object({
  name: z.string().trim().min(2, 'Course name is required').max(150),
  code: z.string().trim().min(2, 'Course code is required').max(25).toUpperCase(),
  programType: z.enum(['UG', 'PG', 'Diploma', 'PhD', 'Certificate']).default('UG'),
  departmentId: objectIdSchema,
  durationYears: z.coerce.number().min(1).max(8),
  totalSemesters: z.coerce.number().int().min(1).max(16),
  totalCredits: z.coerce.number().min(1).max(400).optional().default(160),
  description: z.string().trim().max(500).optional().default(''),
  status: z.enum(['active', 'inactive']).optional(),
});

export const semesterSchema = z.object({
  name: z.string().trim().min(2, 'Semester name required').max(60),
  number: z.coerce.number().int().min(1).max(16),
  courseId: objectIdSchema,
  academicYearId: objectIdSchema,
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(['upcoming', 'active', 'completed']).optional(),
});

export const sectionSchema = z.object({
  name: z.string().trim().min(1, 'Section name required').max(30),
  courseId: objectIdSchema,
  departmentId: objectIdSchema,
  semesterId: objectIdSchema,
  academicYearId: objectIdSchema,
  capacity: z.coerce.number().int().min(1).max(300).default(60),
  classAdvisorId: objectIdSchema.optional().nullable().or(z.literal('')),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(2, 'Subject name required').max(150),
  code: z.string().trim().min(2, 'Subject code required').max(30).toUpperCase(),
  departmentId: objectIdSchema,
  courseId: objectIdSchema,
  semesterNumber: z.coerce.number().int().min(1).max(16),
  credits: z.coerce.number().min(0.5).max(20).default(4),
  type: z.enum(['theory', 'practical', 'elective', 'project']).default('theory'),
  maxInternalMarks: z.coerce.number().min(0).max(200).default(30),
  maxExternalMarks: z.coerce.number().min(0).max(200).default(70),
  passingMarks: z.coerce.number().min(0).max(200).default(40),
  assignedStaffId: objectIdSchema.optional().nullable().or(z.literal('')),
});

export const studentSchema = z.object({
  name: z.string().trim().min(2, 'Student name required').max(120),
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(8).optional(),
  phone: z.string().trim().min(7).max(20),
  gender: z.enum(['male', 'female', 'other']),
  dateOfBirth: z.string().min(1, 'Date of birth required'),
  bloodGroup: z.string().trim().max(10).optional().default(''),
  departmentId: objectIdSchema,
  courseId: objectIdSchema,
  academicYearId: objectIdSchema,
  semesterId: objectIdSchema.optional().nullable().or(z.literal('')),
  sectionId: objectIdSchema.optional().nullable().or(z.literal('')),
  semesterNumber: z.coerce.number().int().min(1).max(16).default(1),
  rollNumber: z.string().trim().max(40).optional().default(''),
  guardian: z.object({
    name: z.string().trim().min(2, 'Guardian name required'),
    relation: z.string().trim().min(2, 'Relation required'),
    phone: z.string().trim().min(7, 'Guardian phone required'),
    email: z.string().trim().email().optional().or(z.literal('')),
    occupation: z.string().trim().optional().default(''),
  }),
  address: z.object({
    street: z.string().trim().min(2, 'Street required'),
    city: z.string().trim().min(2, 'City required'),
    state: z.string().trim().min(2, 'State required'),
    postalCode: z.string().trim().min(3, 'Postal code required'),
    country: z.string().trim().default('India'),
  }),
  status: z.enum(['active', 'promoted', 'transferred', 'alumni', 'suspended', 'dropped']).optional(),
});

export const staffSchema = z.object({
  name: z.string().trim().min(2, 'Staff name required').max(120),
  email: z.string().trim().email('Valid email required'),
  password: z.string().min(8).optional(),
  phone: z.string().trim().min(7).max(20),
  roleKey: z.enum(['hod', 'staff', 'sub_admin']).optional().default('staff'),
  departmentId: objectIdSchema,
  designation: z.string().trim().min(2, 'Designation required').max(100),
  qualification: z.string().trim().min(2, 'Qualification required').max(150),
  experienceYears: z.coerce.number().min(0).max(60).default(0),
  specialization: z.string().trim().max(150).optional().default(''),
  joiningDate: z.string().min(1, 'Joining date required'),
  salary: z.coerce.number().min(0).optional().default(0),
  maxWeeklyHours: z.coerce.number().min(1).max(60).default(24),
  status: z.enum(['active', 'on_leave', 'resigned', 'retired']).optional(),
});

export const bulkAttendanceSchema = z.object({
  date: z.string().min(1, 'Date is required'),
  departmentId: objectIdSchema,
  courseId: objectIdSchema,
  sectionId: objectIdSchema,
  subjectId: objectIdSchema,
  academicYearId: objectIdSchema.optional(),
  semesterId: objectIdSchema.optional(),
  periodNumber: z.coerce.number().int().min(1).max(12).default(1),
  records: z
    .array(
      z.object({
        studentId: objectIdSchema,
        status: z.enum(['present', 'absent', 'late', 'on_duty', 'leave']),
        remarks: z.string().trim().max(200).optional().default(''),
      })
    )
    .min(1, 'At least one student attendance record is required'),
});

export const examinationSchema = z.object({
  name: z.string().trim().min(2, 'Exam name required').max(150),
  code: z.string().trim().min(2).max(30).toUpperCase(),
  type: z.enum(['internal', 'mid_semester', 'semester', 'practical', 'viva']),
  academicYearId: objectIdSchema,
  departmentId: objectIdSchema.optional().nullable().or(z.literal('')),
  courseId: objectIdSchema,
  semesterId: objectIdSchema.optional().nullable().or(z.literal('')),
  semesterNumber: z.coerce.number().int().min(1).max(16),
  startDate: z.string().min(1, 'Start date required'),
  endDate: z.string().min(1, 'End date required'),
  schedules: z
    .array(
      z.object({
        subjectId: objectIdSchema,
        examDate: z.string().min(1),
        startTime: z.string().min(1),
        endTime: z.string().min(1),
        room: z.string().trim().min(1),
        maxMarks: z.coerce.number().min(1).max(500).default(100),
        passingMarks: z.coerce.number().min(0).max(500).default(40),
      })
    )
    .optional()
    .default([]),
});

export const marksEntrySchema = z.object({
  examinationId: objectIdSchema,
  subjectId: objectIdSchema,
  sectionId: objectIdSchema.optional(),
  entries: z
    .array(
      z.object({
        studentId: objectIdSchema,
        internalMarks: z.coerce.number().min(0).max(200).default(0),
        externalMarks: z.coerce.number().min(0).max(200).default(0),
        isAbsent: z.boolean().optional().default(false),
        remarks: z.string().trim().max(200).optional().default(''),
      })
    )
    .min(1),
});

export const feeStructureSchema = z.object({
  name: z.string().trim().min(2, 'Fee structure name required').max(150),
  academicYearId: objectIdSchema,
  courseId: objectIdSchema,
  semesterNumber: z.coerce.number().int().min(1).max(16),
  dueDate: z.string().min(1, 'Due date required'),
  components: z
    .array(
      z.object({
        title: z.string().trim().min(2),
        amount: z.coerce.number().min(0),
        isOptional: z.boolean().optional().default(false),
      })
    )
    .min(1, 'At least one fee component required'),
  lateFeePerDay: z.coerce.number().min(0).default(0),
  allowInstallments: z.boolean().optional().default(true),
});

export const paymentSchema = z.object({
  studentId: objectIdSchema,
  feeStructureId: objectIdSchema,
  amountPaid: z.coerce.number().positive('Payment amount must be positive'),
  concessionAmount: z.coerce.number().min(0).optional().default(0),
  scholarshipName: z.string().trim().max(120).optional().default(''),
  paymentMethod: z.enum(['online', 'upi', 'card', 'bank_transfer', 'cash', 'cheque']),
  transactionRef: z.string().trim().max(100).optional().default(''),
  installmentNumber: z.coerce.number().int().min(1).max(12).default(1),
  remarks: z.string().trim().max(300).optional().default(''),
});

export const timetableSlotSchema = z.object({
  academicYearId: objectIdSchema,
  departmentId: objectIdSchema,
  courseId: objectIdSchema,
  semesterNumber: z.coerce.number().int().min(1).max(16),
  sectionId: objectIdSchema,
  dayOfWeek: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']),
  periodNumber: z.coerce.number().int().min(1).max(12),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  subjectId: objectIdSchema,
  staffId: objectIdSchema,
  room: z.string().trim().min(1, 'Room required').max(50),
});

export const assignmentSchema = z.object({
  title: z.string().trim().min(3, 'Title required').max(200),
  description: z.string().trim().min(5, 'Description required').max(2000),
  departmentId: objectIdSchema,
  courseId: objectIdSchema,
  sectionId: objectIdSchema,
  subjectId: objectIdSchema,
  dueDate: z.string().min(1, 'Due date required'),
  maxMarks: z.coerce.number().min(1).max(200).default(20),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(3, 'Title required').max(200),
  content: z.string().trim().min(5, 'Content required').max(3000),
  category: z.enum(['general', 'academic', 'examination', 'fee', 'event', 'urgent']).default('general'),
  targetRoles: z.array(z.string()).optional().default([]),
  departmentId: objectIdSchema.optional().nullable().or(z.literal('')),
  isPinned: z.boolean().optional().default(false),
  expiresAt: z.string().optional().nullable(),
});

export const leaveRequestSchema = z.object({
  leaveType: z.enum(['sick', 'casual', 'academic', 'on_duty', 'emergency']),
  startDate: z.string().min(1, 'Start date required'),
  endDate: z.string().min(1, 'End date required'),
  reason: z.string().trim().min(5, 'Reason required').max(1000),
});

export const complaintSchema = z.object({
  title: z.string().trim().min(3, 'Title required').max(200),
  description: z.string().trim().min(5, 'Description required').max(2000),
  category: z.enum(['academic', 'infrastructure', 'hostel', 'transport', 'fees', 'harassment', 'other']).default('other'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
});

const hexColorRegex = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;
export const hexColorSchema = z.string().regex(hexColorRegex, 'Must be a valid hex color (e.g. #635BFF)');

export const themeColorsSchema = z.object({
  primary: hexColorSchema,
  secondary: hexColorSchema,
  accent: hexColorSchema,
  background: hexColorSchema,
  sidebar: hexColorSchema,
  card: hexColorSchema,
  text: hexColorSchema,
  textMuted: hexColorSchema.optional(),
  border: hexColorSchema,
});

export const themeSettingsSchema = z.object({
  presetId: z.string().trim().min(1).max(80).default('midnight-aurora'),
  mode: z.enum(['light', 'dark', 'system']).default('dark'),
  colors: themeColorsSchema,
  gradient: z
    .object({
      enabled: z.boolean().default(true),
      angle: z.coerce.number().min(0).max(360).default(135),
      startColor: hexColorSchema.optional(),
      endColor: hexColorSchema.optional(),
    })
    .optional(),
  glassBlur: z.coerce.number().min(0).max(40).default(16),
  borderRadius: z.coerce.number().min(4).max(28).default(16),
  allowUserCustomization: z.boolean().optional(),
});

export const customThemePresetSchema = z.object({
  name: z.string().trim().min(2, 'Preset name required').max(60),
  mode: z.enum(['light', 'dark', 'system']).default('dark'),
  colors: themeColorsSchema,
  gradient: z
    .object({
      enabled: z.boolean().default(true),
      angle: z.coerce.number().min(0).max(360).default(135),
      startColor: hexColorSchema.optional(),
      endColor: hexColorSchema.optional(),
    })
    .optional(),
  glassBlur: z.coerce.number().min(0).max(40).default(16),
  borderRadius: z.coerce.number().min(4).max(28).default(16),
});

export const admissionApplicationSchema = z.object({
  applicantName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(20),
  gender: z.enum(['male', 'female', 'other']).default('male'),
  dateOfBirth: z.string().min(1),
  departmentId: objectIdSchema,
  courseId: objectIdSchema,
  academicYearId: objectIdSchema,
  leadSource: z.enum(['website', 'walk_in', 'referral', 'counselor', 'campaign']).default('website'),
  previousInstitution: z.string().trim().max(200).optional().default(''),
  qualifyingPercentage: z.coerce.number().min(0).max(100),
  entranceScore: z.coerce.number().min(0).max(100).optional().default(0),
  guardianName: z.string().trim().min(2),
  guardianPhone: z.string().trim().min(7),
  city: z.string().trim().min(2).default('Bengaluru'),
  state: z.string().trim().min(2).default('Karnataka'),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const parentLinkSchema = z.object({
  parentName: z.string().trim().min(2).optional(),
  parentEmail: z.string().trim().email(),
  parentPhone: z.string().trim().min(7).optional().default(''),
  studentId: objectIdSchema,
  relationship: z.enum(['Father', 'Mother', 'Guardian']).default('Father'),
  verificationStatus: z.enum(['pending', 'verified', 'revoked']).default('verified'),
});

export const parentMeetingSchema = z.object({
  studentId: objectIdSchema,
  staffId: objectIdSchema,
  scheduledAt: z.string().min(1),
  topic: z.string().trim().min(3).max(200),
  mode: z.enum(['in_person', 'video']).default('in_person'),
  notes: z.string().trim().max(500).optional().default(''),
});

export const qrAttendanceSessionSchema = z.object({
  departmentId: objectIdSchema,
  courseId: objectIdSchema,
  sectionId: objectIdSchema,
  subjectId: objectIdSchema,
  periodNumber: z.coerce.number().int().min(1).max(10).default(1),
  validMinutes: z.coerce.number().int().min(1).max(60).default(10),
  lateAfterMinutes: z.coerce.number().int().min(1).max(60).default(5),
});

export const attendanceCorrectionSchema = z.object({
  attendanceId: objectIdSchema.optional(),
  subjectId: objectIdSchema,
  dateKey: z.string().min(8),
  requestedStatus: z.enum(['present', 'on_duty', 'leave', 'late']),
  reason: z.string().trim().min(5).max(500),
});

export const grievanceSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(2000),
  category: z.enum(['academic', 'examination', 'hostel', 'transport', 'fees', 'harassment', 'infrastructure', 'other']).default('academic'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  departmentId: objectIdSchema.optional().nullable().or(z.literal('')),
  isAnonymous: z.boolean().optional().default(false),
});

export const onlineExamSchema = z.object({
  title: z.string().trim().min(3).max(200),
  subjectId: objectIdSchema,
  courseId: objectIdSchema,
  departmentId: objectIdSchema,
  durationMinutes: z.coerce.number().int().min(5).max(300).default(30),
  totalMarks: z.coerce.number().min(1).max(500).default(50),
  passingMarks: z.coerce.number().min(0).max(500).default(20),
  questionCount: z.coerce.number().int().min(1).max(100).default(5),
  randomizeQuestions: z.boolean().optional().default(true),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
});

export const questionBankSchema = z.object({
  subjectId: objectIdSchema,
  departmentId: objectIdSchema,
  type: z.enum(['mcq', 'descriptive']).default('mcq'),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  questionText: z.string().trim().min(5).max(2000),
  options: z.array(z.string().trim().min(1)).optional().default([]),
  correctAnswer: z.string().trim().optional().default(''),
  marks: z.coerce.number().min(1).max(100).default(5),
});

export const portfolioSchema = z.object({
  headline: z.string().trim().max(200).optional().default(''),
  bio: z.string().trim().max(1500).optional().default(''),
  skills: z.array(z.string().trim()).optional().default([]),
  githubUrl: z.string().trim().optional().default(''),
  linkedinUrl: z.string().trim().optional().default(''),
  portfolioUrl: z.string().trim().optional().default(''),
  projects: z.array(z.object({
    title: z.string().trim().min(2),
    description: z.string().trim().default(''),
    techStack: z.string().trim().default(''),
    repoUrl: z.string().trim().default(''),
  })).optional().default([]),
  internships: z.array(z.object({
    company: z.string().trim().min(2),
    role: z.string().trim().min(2),
    duration: z.string().trim().default(''),
    description: z.string().trim().default(''),
  })).optional().default([]),
  certifications: z.array(z.object({
    title: z.string().trim().min(2),
    issuer: z.string().trim().default(''),
    issuedDate: z.string().trim().default(''),
    credentialId: z.string().trim().default(''),
  })).optional().default([]),
  achievements: z.array(z.string().trim()).optional().default([]),
  workshops: z.array(z.string().trim()).optional().default([]),
});
