import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarCheck, CheckCircle2, History, Pencil, Save } from 'lucide-react';
import { ACTIONS, ATTENDANCE_STATUS, MODULES } from '@edunexus/constants';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { CommonFilterBar } from '@/components/common/Filters';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function AttendancePage() {
  const toast = useToast();
  const { can } = usePermission();
  const canCreate = can(MODULES.ATTENDANCE, ACTIONS.CREATE);
  const [activeTab, setActiveTab] = useState(canCreate ? 'mark' : 'records');

  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [meta, setMeta] = useState(null);
  const [summary, setSummary] = useState({ subjectWise: [], shortageAlerts: [] });
  const [loading, setLoading] = useState(false);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [departmentId, setDepartmentId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [periodNumber, setPeriodNumber] = useState(1);
  const [bulkStatusMap, setBulkStatusMap] = useState({});
  const [editingRecord, setEditingRecord] = useState(null);
  const [editStatus, setEditStatus] = useState('present');
  const [editReason, setEditReason] = useState('');

  const recordsQuery = useListQuery({
    initialFilters: { departmentId: '', status: '' },
    initialSortBy: 'date',
    initialSortOrder: 'desc',
    initialLimit: 25,
  });

  useEffect(() => {
    Promise.all([
      apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/sections').catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
    ]).then(([d, c, sec, sub]) => {
      const depts = d.data?.data || [];
      const crs = c.data?.data || [];
      const secs = sec.data?.data || [];
      const subs = sub.data?.data || [];
      setDepartments(depts);
      setCourses(crs);
      setSections(secs);
      setSubjects(subs);
      if (depts[0]) setDepartmentId(depts[0]._id);
      if (crs[0]) setCourseId(crs[0]._id);
      if (secs[0]) setSectionId(secs[0]._id);
      if (subs[0]) setSubjectId(subs[0]._id);
    });
  }, []);

  const loadSectionStudents = async () => {
    if (!canCreate || !courseId) return;
    try {
      const res = await apiClient.get('/students', {
        params: { courseId, ...(sectionId ? { sectionId } : {}), limit: 100 },
      });
      const list = res.data.data || [];
      setStudents(list);
      const initial = {};
      list.forEach((s) => {
        initial[s._id] = ATTENDANCE_STATUS.PRESENT;
      });
      setBulkStatusMap(initial);
    } catch {
      // ignore
    }
  };

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const [recRes, sumRes] = await Promise.all([
        apiClient.get('/attendance', { params: recordsQuery.queryParams }),
        apiClient.get('/attendance/summary'),
      ]);
      setRecords(recRes.data.data || []);
      setMeta(recRes.data.meta || null);
      setSummary(sumRes.data.data || { subjectWise: [], shortageAlerts: [] });
    } catch (err) {
      toast.error('Load Failed', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [recordsQuery.queryParams]);

  useEffect(() => {
    if (activeTab === 'mark') loadSectionStudents();
    else loadRecords();
  }, [activeTab, courseId, sectionId, loadRecords]);

  const handleBulkSave = async () => {
    if (!students.length || !subjectId || !sectionId) {
      toast.warning('Incomplete Selection', 'Select course, section, subject, and ensure students are enrolled');
      return;
    }
    try {
      const res = await apiClient.post('/attendance/bulk', {
        date,
        departmentId,
        courseId,
        sectionId,
        subjectId,
        periodNumber: Number(periodNumber),
        records: students.map((s) => ({
          studentId: s._id,
          status: bulkStatusMap[s._id] || 'present',
        })),
      });
      toast.success('Attendance Saved', res.data.message);
      loadRecords();
    } catch (err) {
      toast.error('Save Failed', getErrorMessage(err));
    }
  };

  const handleUpdateRecord = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put(`/attendance/${editingRecord._id}`, {
        status: editStatus,
        reason: editReason || 'Verified adjustment',
      });
      toast.success('Attendance Updated', 'Change recorded in audit history');
      setEditingRecord(null);
      loadRecords();
    } catch (err) {
      toast.error('Update Failed', getErrorMessage(err));
    }
  };

  const recordCols = [
    { key: 'date', label: 'Date', sortable: true, render: (r) => formatDate(r.date) },
    {
      key: 'student',
      label: 'Student',
      render: (r) => (
        <div>
          <p className="font-semibold">{r.studentId?.name || '-'}</p>
          <p className="text-xs text-slate-400">{r.studentId?.admissionNumber}</p>
        </div>
      ),
    },
    { key: 'subject', label: 'Subject', render: (r) => `${r.subjectId?.code || ''} ${r.subjectId?.name || ''}` },
    { key: 'periodNumber', label: 'Period', sortable: true, render: (r) => `P${r.periodNumber}` },
    { key: 'status', label: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'audit',
      label: 'Audit Edits',
      render: (r) => (
        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
          <History className="h-3.5 w-3.5" /> {r.auditHistory?.length || 0}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Edit',
      render: (r) => (
        <PermissionGuard module={MODULES.ATTENDANCE} action={ACTIONS.UPDATE}>
          <Button
            size="xs"
            variant="outline"
            onClick={() => {
              setEditingRecord(r);
              setEditStatus(r.status);
              setEditReason('');
            }}
          >
            <Pencil className="h-3 w-3" /> Edit
          </Button>
        </PermissionGuard>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        description="Mark daily & bulk class attendance, monitor subject percentages, and track shortage alerts."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Attendance' }]}
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          ...(canCreate ? [{ value: 'mark', label: 'Mark Bulk Attendance', icon: CalendarCheck }] : []),
          { value: 'records', label: 'Attendance Register', icon: History },
          { value: 'summary', label: 'Reports & Shortage Alerts', icon: AlertTriangle },
        ]}
      />

      {activeTab === 'mark' && canCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Daily Bulk Attendance Sheet</CardTitle>
            <Button size="sm" onClick={handleBulkSave}>
              <Save className="h-4 w-4" /> Submit Attendance ({students.length})
            </Button>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
              <div>
                <Label>Department</Label>
                <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                  {departments.map((d) => <option key={d._id} value={d._id}>{d.code}</option>)}
                </Select>
              </div>
              <div>
                <Label>Course</Label>
                <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                  {courses.map((c) => <option key={c._id} value={c._id}>{c.code}</option>)}
                </Select>
              </div>
              <div>
                <Label>Section</Label>
                <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
                  {sections.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </Select>
              </div>
              <div>
                <Label>Subject</Label>
                <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  {subjects.map((sub) => <option key={sub._id} value={sub._id}>{sub.code} - {sub.name}</option>)}
                </Select>
              </div>
              <div>
                <Label>Period</Label>
                <Input type="number" min={1} max={10} value={periodNumber} onChange={(e) => setPeriodNumber(e.target.value)} />
              </div>
            </div>

            <div className="divide-y divide-white/10 rounded-xl border border-white/10">
              {students.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-400">No students found in this course/section.</p>
              ) : (
                students.map((st) => (
                  <div key={st._id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold">{st.name}</p>
                      <p className="text-xs text-slate-400 font-mono">{st.admissionNumber}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.values(ATTENDANCE_STATUS).map((statusVal) => {
                        const active = bulkStatusMap[st._id] === statusVal;
                        return (
                          <button
                            key={statusVal}
                            type="button"
                            onClick={() => setBulkStatusMap((p) => ({ ...p, [st._id]: statusVal }))}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize border transition-all cursor-pointer ${
                              active
                                ? 'gradient-pill text-white border-transparent'
                                : 'border-slate-300/30 dark:border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            {statusVal.replace('_', ' ')}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'records' && (
        <div className="space-y-4">
          <CommonFilterBar
            query={recordsQuery}
            searchPlaceholder="Search by student name, admission ID, or subject..."
            dateLabel="Attendance Date"
            totalCount={meta?.total}
            itemLabel="records"
            sortOptions={[
              { value: 'date', label: 'Attendance Date' },
              { value: 'periodNumber', label: 'Period #' },
              { value: 'status', label: 'Status' },
              { value: 'createdAt', label: 'Logged Date' },
            ]}
            filters={[
              {
                key: 'departmentId',
                label: 'Department',
                colSpan: 'lg:col-span-3',
                options: departments.map((d) => ({ value: d._id, label: d.code ? `${d.code} — ${d.name}` : d.name })),
              },
              {
                key: 'status',
                label: 'Status',
                colSpan: 'lg:col-span-3',
                options: Object.values(ATTENDANCE_STATUS).map((s) => ({
                  value: s,
                  label: s.replace('_', ' ').toUpperCase(),
                })),
              },
            ]}
          />
          <DataTable
            columns={recordCols}
            data={records}
            loading={loading}
            meta={meta}
            onPageChange={recordsQuery.setPage}
            sortBy={recordsQuery.sortBy}
            sortOrder={recordsQuery.sortOrder}
            onSort={recordsQuery.onTableSort}
            emptyTitle="No attendance records matched"
            emptyDescription="Adjust your student search, date range, department, or status filter."
            emptyActionLabel={recordsQuery.hasActiveFilters ? 'Reset Filters' : undefined}
            onEmptyAction={recordsQuery.hasActiveFilters ? recordsQuery.resetAll : undefined}
          />
        </div>
      )}

      {activeTab === 'summary' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Subject-Wise Attendance</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {summary.subjectWise?.length === 0 ? (
                <p className="text-xs text-slate-400">No attendance data yet.</p>
              ) : (
                summary.subjectWise.map((s) => (
                  <div key={s.subjectId} className="rounded-xl border border-white/10 p-3.5">
                    <div className="flex justify-between text-xs font-semibold mb-1.5">
                      <span>{s.subjectCode} — {s.subjectName}</span>
                      <span className={s.percentage >= 75 ? 'text-emerald-400' : 'text-rose-400'}>
                        {s.percentage}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${s.percentage >= 75 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                        style={{ width: `${s.percentage}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Attendance Shortage Alerts (&lt;{summary.threshold || 75}%)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {summary.shortageAlerts?.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-emerald-400 py-4">
                  <CheckCircle2 className="h-4 w-4" /> All students meet minimum attendance requirements.
                </div>
              ) : (
                summary.shortageAlerts.map((a) => (
                  <div key={a.studentId} className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs">
                    <div>
                      <p className="font-semibold text-white">{a.studentName}</p>
                      <p className="text-slate-300 font-mono">{a.admissionNumber}</p>
                    </div>
                    <span className="font-bold text-rose-400">{a.percentage}% ({a.present}/{a.total})</span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <FormDialog open={Boolean(editingRecord)} onClose={() => setEditingRecord(null)} title="Edit Attendance (Audit Tracked)" maxWidth="max-w-md">
        <form onSubmit={handleUpdateRecord} className="space-y-4">
          <div>
            <Label required>New Status</Label>
            <Select value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
              {Object.values(ATTENDANCE_STATUS).map((s) => (
                <option key={s} value={s}>{s.replace('_', ' ')}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Audit Reason</Label>
            <Input value={editReason} onChange={(e) => setEditReason(e.target.value)} placeholder="Medical certificate / On-duty approval" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditingRecord(null)}>Cancel</Button>
            <Button type="submit">Save Correction</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
