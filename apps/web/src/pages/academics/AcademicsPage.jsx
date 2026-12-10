import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Calendar, Layers, Plus, Users, UserPlus } from 'lucide-react';
import {
  academicYearSchema,
  courseSchema,
  sectionSchema,
  semesterSchema,
  subjectSchema,
} from '@edunexus/validators';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { formatDate } from '@edunexus/shared';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { FormDialog } from '@/components/common/Dialogs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';

export function AcademicsPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('courses');
  const [years, setYears] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogType, setDialogType] = useState(null);
  const [assignSubject, setAssignSubject] = useState(null);
  const [selectedStaffId, setSelectedStaffId] = useState('');

  const yearForm = useForm({ resolver: zodResolver(academicYearSchema) });
  const courseForm = useForm({
    resolver: zodResolver(courseSchema),
    defaultValues: { programType: 'UG', durationYears: 4, totalSemesters: 8, totalCredits: 160 },
  });
  const semesterForm = useForm({ resolver: zodResolver(semesterSchema) });
  const sectionForm = useForm({
    resolver: zodResolver(sectionSchema),
    defaultValues: { capacity: 60 },
  });
  const subjectForm = useForm({
    resolver: zodResolver(subjectSchema),
    defaultValues: { credits: 4, type: 'theory', maxInternalMarks: 30, maxExternalMarks: 70, passingMarks: 40 },
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [yRes, dRes, cRes, semRes, secRes, subRes, stRes] = await Promise.all([
        apiClient.get('/academics/years'),
        apiClient.get('/academics/departments', { params: { limit: 100 } }),
        apiClient.get('/academics/courses', { params: { limit: 100 } }),
        apiClient.get('/academics/semesters'),
        apiClient.get('/academics/sections'),
        apiClient.get('/academics/subjects'),
        apiClient.get('/staff', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      ]);
      setYears(yRes.data.data || []);
      setDepartments(dRes.data.data || []);
      setCourses(cRes.data.data || []);
      setSemesters(semRes.data.data || []);
      setSections(secRes.data.data || []);
      setSubjects(subRes.data.data || []);
      setStaffList(stRes.data.data || []);
    } catch (err) {
      toast.error('Load Failed', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateYear = async (values) => {
    try {
      await apiClient.post('/academics/years', values);
      toast.success('Academic Year Created', values.name);
      setDialogType(null);
      yearForm.reset();
      loadAll();
    } catch (err) {
      toast.error('Error', getErrorMessage(err));
    }
  };

  const handleCreateCourse = async (values) => {
    try {
      await apiClient.post('/academics/courses', values);
      toast.success('Course Created', values.name);
      setDialogType(null);
      courseForm.reset();
      loadAll();
    } catch (err) {
      toast.error('Error', getErrorMessage(err));
    }
  };

  const handleCreateSemester = async (values) => {
    try {
      await apiClient.post('/academics/semesters', values);
      toast.success('Semester Created', values.name);
      setDialogType(null);
      semesterForm.reset();
      loadAll();
    } catch (err) {
      toast.error('Error', getErrorMessage(err));
    }
  };

  const handleCreateSection = async (values) => {
    try {
      await apiClient.post('/academics/sections', values);
      toast.success('Section Created', values.name);
      setDialogType(null);
      sectionForm.reset();
      loadAll();
    } catch (err) {
      toast.error('Error', getErrorMessage(err));
    }
  };

  const handleCreateSubject = async (values) => {
    try {
      await apiClient.post('/academics/subjects', values);
      toast.success('Subject Created', values.name);
      setDialogType(null);
      subjectForm.reset();
      loadAll();
    } catch (err) {
      toast.error('Error', getErrorMessage(err));
    }
  };

  const handleAssignStaff = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch(`/academics/subjects/${assignSubject._id}/assign-staff`, {
        staffId: selectedStaffId || null,
      });
      toast.success('Faculty Assigned', `Updated faculty for ${assignSubject.code}`);
      setAssignSubject(null);
      loadAll();
    } catch (err) {
      toast.error('Assign Failed', getErrorMessage(err));
    }
  };

  const yearCols = [
    { key: 'name', label: 'Academic Year', render: (r) => <span className="font-semibold">{r.name}</span> },
    { key: 'startDate', label: 'Start Date', render: (r) => formatDate(r.startDate) },
    { key: 'endDate', label: 'End Date', render: (r) => formatDate(r.endDate) },
    { key: 'isCurrent', label: 'Current', render: (r) => (r.isCurrent ? <Badge variant="success">Active Term</Badge> : '-') },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  const courseCols = [
    { key: 'name', label: 'Program / Course', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-slate-400">{r.code}</p></div> },
    { key: 'programType', label: 'Level', render: (r) => <Badge variant="purple">{r.programType}</Badge> },
    { key: 'department', label: 'Department', render: (r) => r.departmentId?.name || '-' },
    { key: 'durationYears', label: 'Duration', render: (r) => `${r.durationYears} Yrs (${r.totalSemesters} Sems)` },
    { key: 'totalCredits', label: 'Credits' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  const semesterCols = [
    { key: 'name', label: 'Semester', render: (r) => <span className="font-semibold">{r.name} (Sem {r.number})</span> },
    { key: 'course', label: 'Course', render: (r) => r.courseId?.name || '-' },
    { key: 'academicYear', label: 'Academic Year', render: (r) => r.academicYearId?.name || '-' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  const sectionCols = [
    { key: 'name', label: 'Section', render: (r) => <Badge variant="primary">{r.name}</Badge> },
    { key: 'course', label: 'Course', render: (r) => r.courseId?.name || '-' },
    { key: 'department', label: 'Department', render: (r) => r.departmentId?.code || '-' },
    { key: 'semester', label: 'Semester', render: (r) => r.semesterId?.name || '-' },
    { key: 'capacity', label: 'Seat Capacity' },
  ];

  const subjectCols = [
    { key: 'name', label: 'Subject', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-slate-400">{r.code}</p></div> },
    { key: 'course', label: 'Course', render: (r) => r.courseId?.code || '-' },
    { key: 'semesterNumber', label: 'Sem', render: (r) => `Sem ${r.semesterNumber}` },
    { key: 'credits', label: 'Credits' },
    { key: 'type', label: 'Type', render: (r) => <Badge variant="info">{r.type}</Badge> },
    { key: 'assignedStaff', label: 'Faculty', render: (r) => r.assignedStaffId?.name || <span className="text-slate-400 text-xs">Unassigned</span> },
    {
      key: 'actions',
      label: 'Allocate',
      render: (r) => (
        <PermissionGuard module={MODULES.ACADEMICS} action={ACTIONS.ASSIGN}>
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              setAssignSubject(r);
              setSelectedStaffId(r.assignedStaffId?._id || '');
            }}
          >
            <UserPlus className="h-3.5 w-3.5" /> Assign
          </Button>
        </PermissionGuard>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Configuration"
        description="Configure academic years, degree programs, semesters, class sections, and subject-faculty allocations."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Academics' }]}
        actions={
          <PermissionGuard module={MODULES.ACADEMICS} action={ACTIONS.CREATE}>
            <Button onClick={() => setDialogType(activeTab)}>
              <Plus className="h-4 w-4" /> Add {activeTab.slice(0, -1)}
            </Button>
          </PermissionGuard>
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'years', label: 'Academic Years', icon: Calendar, count: years.length },
          { value: 'courses', label: 'Courses & Programs', icon: BookOpen, count: courses.length },
          { value: 'semesters', label: 'Semesters', icon: Layers, count: semesters.length },
          { value: 'sections', label: 'Sections', icon: Users, count: sections.length },
          { value: 'subjects', label: 'Subjects & Credits', icon: BookOpen, count: subjects.length },
        ]}
      />

      {activeTab === 'years' && <DataTable columns={yearCols} data={years} loading={loading} />}
      {activeTab === 'courses' && <DataTable columns={courseCols} data={courses} loading={loading} />}
      {activeTab === 'semesters' && <DataTable columns={semesterCols} data={semesters} loading={loading} />}
      {activeTab === 'sections' && <DataTable columns={sectionCols} data={sections} loading={loading} />}
      {activeTab === 'subjects' && <DataTable columns={subjectCols} data={subjects} loading={loading} />}

      {/* Create Academic Year */}
      <FormDialog open={dialogType === 'years'} onClose={() => setDialogType(null)} title="Add Academic Year">
        <form onSubmit={yearForm.handleSubmit(handleCreateYear)} className="space-y-4">
          <div><Label required>Name</Label><Input placeholder="2027-2028" {...yearForm.register('name')} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label required>Start Date</Label><Input type="date" {...yearForm.register('startDate')} /></div>
            <div><Label required>End Date</Label><Input type="date" {...yearForm.register('endDate')} /></div>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" {...yearForm.register('isCurrent')} className="accent-[#635BFF]" />
            Set as Current Active Academic Year
          </label>
          <div className="flex justify-end gap-2"><Button type="submit">Save Academic Year</Button></div>
        </form>
      </FormDialog>

      {/* Create Course */}
      <FormDialog open={dialogType === 'courses'} onClose={() => setDialogType(null)} title="Create Course / Program">
        <form onSubmit={courseForm.handleSubmit(handleCreateCourse)} className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Label required>Course Name</Label><Input placeholder="B.Tech Artificial Intelligence" {...courseForm.register('name')} /></div>
          <div><Label required>Code</Label><Input placeholder="BTAI" {...courseForm.register('code')} /></div>
          <div>
            <Label required>Program Type</Label>
            <Select {...courseForm.register('programType')}>
              <option value="UG">UG</option>
              <option value="PG">PG</option>
              <option value="Diploma">Diploma</option>
              <option value="PhD">PhD</option>
            </Select>
          </div>
          <div className="col-span-2">
            <Label required>Department</Label>
            <Select {...courseForm.register('departmentId')}>
              <option value="">Select Department</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </div>
          <div><Label required>Duration (Years)</Label><Input type="number" {...courseForm.register('durationYears')} /></div>
          <div><Label required>Total Semesters</Label><Input type="number" {...courseForm.register('totalSemesters')} /></div>
          <div className="col-span-2 flex justify-end"><Button type="submit">Create Course</Button></div>
        </form>
      </FormDialog>

      {/* Create Semester */}
      <FormDialog open={dialogType === 'semesters'} onClose={() => setDialogType(null)} title="Create Semester">
        <form onSubmit={semesterForm.handleSubmit(handleCreateSemester)} className="space-y-4">
          <div><Label required>Semester Name</Label><Input placeholder="Semester 4" {...semesterForm.register('name')} /></div>
          <div><Label required>Semester Number</Label><Input type="number" {...semesterForm.register('number')} /></div>
          <div>
            <Label required>Course</Label>
            <Select {...semesterForm.register('courseId')}>
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Academic Year</Label>
            <Select {...semesterForm.register('academicYearId')}>
              <option value="">Select Year</option>
              {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
            </Select>
          </div>
          <div className="flex justify-end"><Button type="submit">Create Semester</Button></div>
        </form>
      </FormDialog>

      {/* Create Section */}
      <FormDialog open={dialogType === 'sections'} onClose={() => setDialogType(null)} title="Create Class Section">
        <form onSubmit={sectionForm.handleSubmit(handleCreateSection)} className="grid grid-cols-2 gap-4">
          <div><Label required>Section Name</Label><Input placeholder="CSE-B" {...sectionForm.register('name')} /></div>
          <div><Label required>Capacity</Label><Input type="number" {...sectionForm.register('capacity')} /></div>
          <div className="col-span-2">
            <Label required>Department</Label>
            <Select {...sectionForm.register('departmentId')}>
              <option value="">Select Department</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Course</Label>
            <Select {...sectionForm.register('courseId')}>
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Semester</Label>
            <Select {...sectionForm.register('semesterId')}>
              <option value="">Select Semester</option>
              {semesters.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.courseId?.code})</option>)}
            </Select>
          </div>
          <div className="col-span-2">
            <Label required>Academic Year</Label>
            <Select {...sectionForm.register('academicYearId')}>
              <option value="">Select Year</option>
              {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
            </Select>
          </div>
          <div className="col-span-2 flex justify-end"><Button type="submit">Create Section</Button></div>
        </form>
      </FormDialog>

      {/* Create Subject */}
      <FormDialog open={dialogType === 'subjects'} onClose={() => setDialogType(null)} title="Create Subject">
        <form onSubmit={subjectForm.handleSubmit(handleCreateSubject)} className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Label required>Subject Name</Label><Input placeholder="Computer Networks" {...subjectForm.register('name')} /></div>
          <div><Label required>Subject Code</Label><Input placeholder="CS304" {...subjectForm.register('code')} /></div>
          <div>
            <Label required>Type</Label>
            <Select {...subjectForm.register('type')}>
              <option value="theory">Theory</option>
              <option value="practical">Practical</option>
              <option value="elective">Elective</option>
              <option value="project">Project</option>
            </Select>
          </div>
          <div>
            <Label required>Department</Label>
            <Select {...subjectForm.register('departmentId')}>
              <option value="">Select Department</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Course</Label>
            <Select {...subjectForm.register('courseId')}>
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          </div>
          <div><Label required>Semester #</Label><Input type="number" {...subjectForm.register('semesterNumber')} /></div>
          <div><Label required>Credits</Label><Input type="number" step="0.5" {...subjectForm.register('credits')} /></div>
          <div><Label>Max Internal</Label><Input type="number" {...subjectForm.register('maxInternalMarks')} /></div>
          <div><Label>Max External</Label><Input type="number" {...subjectForm.register('maxExternalMarks')} /></div>
          <div className="col-span-2 flex justify-end"><Button type="submit">Create Subject</Button></div>
        </form>
      </FormDialog>

      {/* Assign Staff to Subject */}
      <FormDialog
        open={Boolean(assignSubject)}
        onClose={() => setAssignSubject(null)}
        title={`Allocate Faculty — ${assignSubject?.code || ''}`}
      >
        <form onSubmit={handleAssignStaff} className="space-y-4">
          <div>
            <Label>Select Faculty Member</Label>
            <Select value={selectedStaffId} onChange={(e) => setSelectedStaffId(e.target.value)}>
              <option value="">Unassigned</option>
              {staffList.map((st) => (
                <option key={st._id} value={st._id}>
                  {st.name} ({st.employeeCode}) — {st.departmentId?.code}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAssignSubject(null)}>Cancel</Button>
            <Button type="submit">Save Allocation</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
