import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ClipboardList, Plus, Send, Trash2 } from 'lucide-react';
import { assignmentSchema } from '@edunexus/validators';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { CommonFilterBar } from '@/components/common/Filters';
import { ConfirmDialog, FormDialog } from '@/components/common/Dialogs';
import { Pagination } from '@/components/common/Pagination';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyAndErrorState';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { FileUploader } from '@/components/common/ExportAndUpload';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';

export function AssignmentsPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);

  const [assignments, setAssignments] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [submitModal, setSubmitModal] = useState(null);
  const [submissionsModal, setSubmissionsModal] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [submitText, setSubmitText] = useState('');
  const [submitFile, setSubmitFile] = useState(null);

  const query = useListQuery({
    initialFilters: { departmentId: '', subjectId: '', sectionId: '' },
    initialSortBy: 'dueDate',
    initialSortOrder: 'asc',
    initialLimit: 12,
  });

  const form = useForm({
    resolver: zodResolver(assignmentSchema),
    defaultValues: { maxMarks: 20 },
  });

  useEffect(() => {
    Promise.all([
      apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/sections').catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
    ]).then(([dRes, cRes, secRes, subRes]) => {
      setDepartments(dRes.data.data || []);
      setCourses(cRes.data.data || []);
      setSections(secRes.data.data || []);
      setSubjects(subRes.data.data || []);
    });
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const aRes = await apiClient.get('/assignments', { params: query.queryParams });
      setAssignments(aRes.data.data || []);
      setMeta(aRes.data.meta || null);
    } catch (err) {
      toast.error('Failed to load assignments', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query.queryParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (values) => {
    try {
      await apiClient.post('/assignments', values);
      toast.success('Assignment Published', values.title);
      setCreateOpen(false);
      form.reset();
      loadData();
    } catch (err) {
      toast.error('Create Failed', getErrorMessage(err));
    }
  };

  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('content', submitText);
      if (submitFile) fd.append('file', submitFile);
      await apiClient.post(`/assignments/${submitModal._id}/submit`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Submitted', 'Your assignment submission was uploaded');
      setSubmitModal(null);
      setSubmitText('');
      setSubmitFile(null);
      loadData();
    } catch (err) {
      toast.error('Submission Failed', getErrorMessage(err));
    }
  };

  const openSubmissions = async (assignment) => {
    setSubmissionsModal(assignment);
    try {
      const res = await apiClient.get(`/assignments/${assignment._id}/submissions`);
      setSubmissions(res.data.data || []);
    } catch (err) {
      toast.error('Load Failed', getErrorMessage(err));
    }
  };

  const handleEvaluate = async (subId, marksObtained, feedback) => {
    try {
      await apiClient.patch(`/assignments/submissions/${subId}/evaluate`, {
        marksObtained: Number(marksObtained),
        feedback,
      });
      toast.success('Evaluated', 'Marks and feedback saved');
      openSubmissions(submissionsModal);
    } catch (err) {
      toast.error('Evaluation Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments & Coursework"
        description="Publish coursework, upload student submissions, and record faculty evaluations."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Assignments' }]}
        actions={
          !isStudent && (
            <PermissionGuard module={MODULES.ASSIGNMENTS} action={ACTIONS.CREATE}>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Publish Assignment
              </Button>
            </PermissionGuard>
          )
        }
      />

      <CommonFilterBar
        query={query}
        searchPlaceholder="Search assignments by title or instructions..."
        dateLabel="Due Date"
        totalCount={meta?.total}
        itemLabel="assignments"
        sortOptions={[
          { value: 'dueDate', label: 'Due Date' },
          { value: 'title', label: 'Title' },
          { value: 'maxMarks', label: 'Max Marks' },
          { value: 'createdAt', label: 'Published Date' },
        ]}
        filters={[
          ...(!isStudent
            ? [
                {
                  key: 'departmentId',
                  label: 'Departments',
                  colSpan: 'lg:col-span-2',
                  options: departments.map((d) => ({ value: d._id, label: d.code || d.name })),
                },
                {
                  key: 'subjectId',
                  label: 'Subjects',
                  colSpan: 'lg:col-span-2',
                  options: subjects.map((s) => ({ value: s._id, label: s.code || s.name })),
                },
                {
                  key: 'sectionId',
                  label: 'Sections',
                  colSpan: 'lg:col-span-2',
                  options: sections.map((sec) => ({ value: sec._id, label: `Sec ${sec.name}` })),
                },
              ]
            : []),
        ]}
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : assignments.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              title="No assignments matched"
              description="Try adjusting your search, due date range, subject, or section filter."
              actionLabel={query.hasActiveFilters ? 'Reset Filters' : undefined}
              onAction={query.hasActiveFilters ? query.resetAll : undefined}
            />
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
            {assignments.map((asg) => (
              <Card key={asg._id}>
                <CardHeader>
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ClipboardList className="h-4 w-4 text-[#8B5CF6]" /> {asg.title}
                    </CardTitle>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {asg.subjectId?.code} · Sec {asg.sectionId?.name} · Max {asg.maxMarks} Marks
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={asg.mySubmission ? asg.mySubmission.status : asg.status} />
                    {!isStudent && (
                      <PermissionGuard module={MODULES.ASSIGNMENTS} action={ACTIONS.DELETE}>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(asg)}
                          className="text-slate-400 hover:text-rose-400 cursor-pointer"
                          aria-label={`Delete ${asg.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </PermissionGuard>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs text-slate-500 dark:text-slate-300 leading-relaxed">
                    {asg.description}
                  </p>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10">
                    <span className="text-slate-400">Due: {formatDate(asg.dueDate)}</span>
                    {isStudent ? (
                      asg.mySubmission ? (
                        <span className="text-emerald-400 font-semibold">
                          {asg.mySubmission.status === 'evaluated'
                            ? `Score: ${asg.mySubmission.marksObtained}/${asg.maxMarks}`
                            : 'Submitted'}
                        </span>
                      ) : (
                        <Button size="xs" onClick={() => setSubmitModal(asg)}>
                          <Send className="h-3.5 w-3.5" /> Submit Work
                        </Button>
                      )
                    ) : (
                      <Button size="xs" variant="outline" onClick={() => openSubmissions(asg)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Review Submissions
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Pagination meta={meta} onPageChange={query.setPage} />
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await apiClient.delete(`/assignments/${deleteTarget._id}`);
            toast.success('Assignment Removed', deleteTarget.title);
            setDeleteTarget(null);
            loadData();
          } catch (err) {
            toast.error('Delete Failed', getErrorMessage(err));
          } finally {
            setDeleting(false);
          }
        }}
        loading={deleting}
        title="Delete Assignment"
        description={
          deleteTarget ? `Delete "${deleteTarget.title}" and all associated student submissions?` : undefined
        }
        confirmLabel="Delete"
      />

      {/* Create Assignment */}
      <FormDialog open={createOpen} onClose={() => setCreateOpen(false)} title="Publish New Assignment">
        <form onSubmit={form.handleSubmit(handleCreate)} className="grid grid-cols-2 gap-3.5">
          <div className="col-span-2"><Label required>Title</Label><Input {...form.register('title')} /></div>
          <div className="col-span-2"><Label required>Instructions</Label><Textarea {...form.register('description')} /></div>
          <div>
            <Label required>Department</Label>
            <Select {...form.register('departmentId')}>
              <option value="">Select Dept</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Course</Label>
            <Select {...form.register('courseId')}>
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.code}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Section</Label>
            <Select {...form.register('sectionId')}>
              <option value="">Select Section</option>
              {sections.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Subject</Label>
            <Select {...form.register('subjectId')}>
              <option value="">Select Subject</option>
              {subjects.map((sub) => <option key={sub._id} value={sub._id}>{sub.code}</option>)}
            </Select>
          </div>
          <div><Label required>Due Date</Label><Input type="date" {...form.register('dueDate')} /></div>
          <div><Label required>Max Marks</Label><Input type="number" {...form.register('maxMarks')} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Publish Assignment</Button>
          </div>
        </form>
      </FormDialog>

      {/* Student Submit */}
      <FormDialog open={Boolean(submitModal)} onClose={() => setSubmitModal(null)} title={`Submit: ${submitModal?.title || ''}`}>
        <form onSubmit={handleStudentSubmit} className="space-y-4">
          <div>
            <Label>Submission Notes / Links</Label>
            <Textarea value={submitText} onChange={(e) => setSubmitText(e.target.value)} placeholder="Write your solution summary or notes..." />
          </div>
          <FileUploader file={submitFile} onFileSelect={setSubmitFile} label="Attach Assignment File (Optional)" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSubmitModal(null)}>Cancel</Button>
            <Button type="submit">Submit Assignment</Button>
          </div>
        </form>
      </FormDialog>

      {/* Staff Evaluate Submissions */}
      <FormDialog open={Boolean(submissionsModal)} onClose={() => setSubmissionsModal(null)} title={`Submissions — ${submissionsModal?.title || ''}`} maxWidth="max-w-2xl">
        <div className="space-y-3">
          {submissions.length === 0 ? (
            <p className="text-xs text-slate-400">No student submissions yet.</p>
          ) : (
            submissions.map((sub) => (
              <div key={sub._id} className="rounded-xl border border-white/10 p-3.5 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold text-sm">{sub.studentId?.name} ({sub.studentId?.admissionNumber})</span>
                  <StatusBadge status={sub.status} />
                </div>
                <p className="text-slate-300">{sub.content || 'File submission'}</p>
                {sub.fileUrl && <a href={sub.fileUrl} target="_blank" rel="noreferrer" className="text-[#8B5CF6] underline">View Attached File</a>}
                <div className="flex items-center gap-2 pt-1">
                  <Input
                    type="number"
                    defaultValue={sub.marksObtained ?? submissionsModal.maxMarks}
                    id={`marks-${sub._id}`}
                    className="w-24 h-8 text-xs"
                  />
                  <Input
                    defaultValue={sub.feedback || 'Well structured solution'}
                    id={`fb-${sub._id}`}
                    className="flex-1 h-8 text-xs"
                  />
                  <Button
                    size="xs"
                    onClick={() =>
                      handleEvaluate(
                        sub._id,
                        document.getElementById(`marks-${sub._id}`).value,
                        document.getElementById(`fb-${sub._id}`).value
                      )
                    }
                  >
                    Grade
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </FormDialog>
    </div>
  );
}
