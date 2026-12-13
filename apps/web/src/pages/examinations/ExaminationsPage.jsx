import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Award, CheckCircle2, FileSpreadsheet, Plus, Send, Trash2 } from 'lucide-react';
import { examinationSchema } from '@edunexus/validators';
import { ACTIONS, EXAM_TYPES, MODULES, ROLES } from '@edunexus/constants';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { CommonFilterBar } from '@/components/common/Filters';
import { ConfirmDialog, FormDialog } from '@/components/common/Dialogs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function ExaminationsPage() {
  const toast = useToast();
  const { can, hasRole } = usePermission();
  const [activeTab, setActiveTab] = useState('exams');
  const [exams, setExams] = useState([]);
  const [examsMeta, setExamsMeta] = useState(null);
  const [marks, setMarks] = useState([]);
  const [courses, setCourses] = useState([]);
  const [years, setYears] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [examDialogOpen, setExamDialogOpen] = useState(false);
  const [deleteExamTarget, setDeleteExamTarget] = useState(null);
  const [deletingExam, setDeletingExam] = useState(false);

  const examQuery = useListQuery({
    initialFilters: { courseId: '', type: '', status: '' },
    initialSortBy: 'startDate',
    initialSortOrder: 'desc',
    initialLimit: 15,
  });

  // Marks Entry State
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [marksInputMap, setMarksInputMap] = useState({});

  const form = useForm({
    resolver: zodResolver(examinationSchema),
    defaultValues: { type: 'semester', semesterNumber: 3 },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [exRes, mkRes, cRes, yRes, subRes, stRes] = await Promise.all([
        apiClient.get('/examinations', { params: examQuery.queryParams }),
        apiClient.get('/marks').catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/years').catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
        apiClient.get('/students', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      ]);
      const exList = exRes.data.data || [];
      setExams(exList);
      setExamsMeta(exRes.data.meta || null);
      setMarks(mkRes.data.data || []);
      setCourses(cRes.data.data || []);
      setYears(yRes.data.data || []);
      setSubjects(subRes.data.data || []);
      setStudents(stRes.data.data || []);
      if (exList[0] && !selectedExamId) setSelectedExamId(exList[0]._id);
      if (subRes.data.data?.[0] && !selectedSubjectId) setSelectedSubjectId(subRes.data.data[0]._id);
    } catch (err) {
      toast.error('Load Failed', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [examQuery.queryParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateExam = async (values) => {
    try {
      await apiClient.post('/examinations', values);
      toast.success('Examination Scheduled', values.name);
      setExamDialogOpen(false);
      form.reset();
      loadData();
    } catch (err) {
      toast.error('Create Failed', getErrorMessage(err));
    }
  };

  const handleSubmitMarks = async () => {
    if (!selectedExamId || !selectedSubjectId || !students.length) return;
    try {
      const entries = students.map((st) => ({
        studentId: st._id,
        internalMarks: Number(marksInputMap[st._id]?.internal ?? 24),
        externalMarks: Number(marksInputMap[st._id]?.external ?? 56),
      }));
      const res = await apiClient.post('/marks', {
        examinationId: selectedExamId,
        subjectId: selectedSubjectId,
        entries,
      });
      toast.success('Marks Submitted', res.data.message);
      loadData();
      setActiveTab('verify');
    } catch (err) {
      toast.error('Marks Entry Failed', getErrorMessage(err));
    }
  };

  const handleVerifyMarks = async (decision) => {
    const submittedIds = marks
      .filter((m) => m.workflowStatus === 'submitted')
      .map((m) => m._id);
    if (!submittedIds.length) {
      toast.info('Nothing Pending', 'No submitted marks waiting for HOD verification');
      return;
    }
    try {
      const res = await apiClient.post('/marks/verify', { markIds: submittedIds, decision });
      toast.success('Verification Complete', res.data.message);
      loadData();
    } catch (err) {
      toast.error('Verification Failed', getErrorMessage(err));
    }
  };

  const handlePublishResults = async (examId) => {
    try {
      const res = await apiClient.post('/results/publish', { examinationId: examId });
      toast.success('Results Published', res.data.message);
      loadData();
    } catch (err) {
      toast.error('Publish Failed', getErrorMessage(err));
    }
  };

  const examCols = [
    { key: 'name', label: 'Examination', sortable: true, render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-slate-400">{r.code}</p></div> },
    { key: 'type', label: 'Type', sortable: true, render: (r) => <span className="capitalize text-xs">{r.type.replace('_', ' ')}</span> },
    { key: 'course', label: 'Course / Sem', render: (r) => `${r.courseId?.code || ''} · Sem ${r.semesterNumber}` },
    { key: 'startDate', label: 'Window', sortable: true, render: (r) => `${formatDate(r.startDate)} – ${formatDate(r.endDate)}` },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <PermissionGuard module={MODULES.RESULTS} action={ACTIONS.APPROVE}>
            {hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN) && r.status !== 'published' && (
              <Button size="xs" variant="success" onClick={() => handlePublishResults(r._id)}>
                <Award className="h-3.5 w-3.5" /> Publish Results
              </Button>
            )}
          </PermissionGuard>
          <PermissionGuard module={MODULES.EXAMINATIONS} action={ACTIONS.DELETE}>
            {r.status !== 'published' && (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setDeleteExamTarget(r)}
                className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                title="Delete Draft Exam"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </PermissionGuard>
        </div>
      ),
    },
  ];

  const markCols = [
    { key: 'student', label: 'Student', render: (r) => `${r.studentId?.name || ''} (${r.studentId?.admissionNumber || ''})` },
    { key: 'subject', label: 'Subject', render: (r) => `${r.subjectId?.code || ''} - ${r.subjectId?.name || ''}` },
    { key: 'scores', label: 'Marks (Int + Ext)', render: (r) => `${r.internalMarks} + ${r.externalMarks} = ${r.totalMarks}/${r.maxMarks}` },
    { key: 'grade', label: 'Grade', render: (r) => <span className="font-bold text-[#8B5CF6]">{r.grade}</span> },
    { key: 'workflowStatus', label: 'Workflow', render: (r) => <StatusBadge status={r.workflowStatus} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Examinations & Marks Workflow"
        description="Schedule exams, enter faculty marks, complete HOD verification, and publish official CGPA results."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Examinations' }]}
        actions={
          <PermissionGuard module={MODULES.EXAMINATIONS} action={ACTIONS.CREATE}>
            <Button onClick={() => setExamDialogOpen(true)}>
              <Plus className="h-4 w-4" /> Schedule Exam
            </Button>
          </PermissionGuard>
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'exams', label: 'Exam Schedules', icon: FileSpreadsheet, count: exams.length },
          ...(can(MODULES.MARKS, ACTIONS.CREATE)
            ? [{ value: 'entry', label: 'Faculty Marks Entry', icon: Send }]
            : []),
          { value: 'verify', label: 'Verification & Ledger', icon: CheckCircle2, count: marks.length },
        ]}
      />

      {activeTab === 'exams' && (
        <div className="space-y-4">
          <CommonFilterBar
            query={examQuery}
            searchPlaceholder="Search exams by name or code..."
            dateLabel="Exam Start Date"
            totalCount={examsMeta?.total}
            itemLabel="exams"
            sortOptions={[
              { value: 'startDate', label: 'Start Date' },
              { value: 'name', label: 'Exam Name' },
              { value: 'type', label: 'Exam Type' },
              { value: 'semesterNumber', label: 'Semester' },
              { value: 'status', label: 'Status' },
            ]}
            filters={[
              {
                key: 'courseId',
                label: 'Courses',
                colSpan: 'lg:col-span-2',
                options: courses.map((c) => ({ value: c._id, label: c.code || c.name })),
              },
              {
                key: 'type',
                label: 'Types',
                colSpan: 'lg:col-span-2',
                options: Object.values(EXAM_TYPES).map((t) => ({ value: t, label: t.replace('_', ' ').toUpperCase() })),
              },
              {
                key: 'status',
                label: 'Statuses',
                colSpan: 'lg:col-span-2',
                options: [
                  { value: 'scheduled', label: 'Scheduled' },
                  { value: 'ongoing', label: 'Ongoing' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'published', label: 'Published' },
                ],
              },
            ]}
          />
          <DataTable
            columns={examCols}
            data={exams}
            loading={loading}
            meta={examsMeta}
            onPageChange={examQuery.setPage}
            sortBy={examQuery.sortBy}
            sortOrder={examQuery.sortOrder}
            onSort={examQuery.onTableSort}
            emptyTitle="No examinations matched"
            emptyDescription="Adjust your search, course, exam type, or date range."
            emptyActionLabel={examQuery.hasActiveFilters ? 'Reset Filters' : undefined}
            onEmptyAction={examQuery.hasActiveFilters ? examQuery.resetAll : undefined}
          />
          <ConfirmDialog
            open={Boolean(deleteExamTarget)}
            onClose={() => setDeleteExamTarget(null)}
            onConfirm={async () => {
              setDeletingExam(true);
              try {
                await apiClient.delete(`/examinations/${deleteExamTarget._id}`);
                toast.success('Examination Deleted', `${deleteExamTarget.code} removed`);
                setDeleteExamTarget(null);
                loadData();
              } catch (err) {
                toast.error('Delete Failed', getErrorMessage(err));
              } finally {
                setDeletingExam(false);
              }
            }}
            loading={deletingExam}
            title="Delete Examination"
            description={
              deleteExamTarget
                ? `Delete ${deleteExamTarget.name} (${deleteExamTarget.code})? Exams with entered marks cannot be deleted.`
                : undefined
            }
            confirmLabel="Delete Exam"
          />
        </div>
      )}

      {activeTab === 'entry' && (
        <Card>
          <CardHeader>
            <CardTitle>Enter Subject Marks</CardTitle>
            <Button size="sm" onClick={handleSubmitMarks}>
              <Send className="h-4 w-4" /> Submit Marks for HOD Verification
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Examination</Label>
                <Select value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)}>
                  {exams.map((ex) => <option key={ex._id} value={ex._id}>{ex.name} ({ex.code})</option>)}
                </Select>
              </div>
              <div>
                <Label>Subject</Label>
                <Select value={selectedSubjectId} onChange={(e) => setSelectedSubjectId(e.target.value)}>
                  {subjects.map((s) => <option key={s._id} value={s._id}>{s.code} — {s.name}</option>)}
                </Select>
              </div>
            </div>
            <div className="divide-y divide-white/10 rounded-xl border border-white/10">
              {students.map((st) => (
                <div key={st._id} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center px-4 py-3 text-xs">
                  <div className="sm:col-span-2">
                    <p className="font-semibold text-sm">{st.name}</p>
                    <p className="text-slate-400 font-mono">{st.admissionNumber}</p>
                  </div>
                  <div>
                    <Label>Internal (Max 30)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={30}
                      value={marksInputMap[st._id]?.internal ?? 24}
                      onChange={(e) =>
                        setMarksInputMap((p) => ({
                          ...p,
                          [st._id]: { ...p[st._id], internal: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <Label>External (Max 70)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={70}
                      value={marksInputMap[st._id]?.external ?? 56}
                      onChange={(e) =>
                        setMarksInputMap((p) => ({
                          ...p,
                          [st._id]: { ...p[st._id], external: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'verify' && (
        <div className="space-y-4">
          <PermissionGuard module={MODULES.MARKS} action={ACTIONS.APPROVE}>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="success" onClick={() => handleVerifyMarks('approve')}>
                <CheckCircle2 className="h-4 w-4" /> HOD Verify Submitted Marks
              </Button>
              <Button size="sm" variant="danger" onClick={() => handleVerifyMarks('reject')}>
                Reject Submitted Marks
              </Button>
            </div>
          </PermissionGuard>
          <DataTable columns={markCols} data={marks} loading={loading} />
        </div>
      )}

      <FormDialog open={examDialogOpen} onClose={() => setExamDialogOpen(false)} title="Schedule Examination">
        <form onSubmit={form.handleSubmit(handleCreateExam)} className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Label required>Exam Name</Label><Input placeholder="End Semester Examination" {...form.register('name')} /></div>
          <div><Label required>Exam Code</Label><Input placeholder="ESE-2026-S3" {...form.register('code')} /></div>
          <div>
            <Label required>Type</Label>
            <Select {...form.register('type')}>
              {Object.values(EXAM_TYPES).map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Course</Label>
            <Select {...form.register('courseId')}>
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Academic Year</Label>
            <Select {...form.register('academicYearId')}>
              <option value="">Select Year</option>
              {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
            </Select>
          </div>
          <div><Label required>Semester #</Label><Input type="number" {...form.register('semesterNumber')} /></div>
          <div />
          <div><Label required>Start Date</Label><Input type="date" {...form.register('startDate')} /></div>
          <div><Label required>End Date</Label><Input type="date" {...form.register('endDate')} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setExamDialogOpen(false)}>Cancel</Button>
            <Button type="submit">Schedule Exam</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
