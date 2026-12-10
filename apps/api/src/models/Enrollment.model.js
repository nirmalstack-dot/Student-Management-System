import mongoose from 'mongoose';

const enrollmentSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    academicYearId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
    },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    semesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Semester', default: null },
    sectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Section', default: null },
    semesterNumber: { type: Number, required: true, default: 1 },
    status: {
      type: String,
      enum: ['enrolled', 'promoted', 'completed', 'dropped'],
      default: 'enrolled',
    },
  },
  { timestamps: true }
);

enrollmentSchema.index({ studentId: 1, academicYearId: 1, semesterNumber: 1 }, { unique: true });

export const Enrollment = mongoose.model('Enrollment', enrollmentSchema);
