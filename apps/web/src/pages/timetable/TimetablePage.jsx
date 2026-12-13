import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, Clock, LayoutGrid, MapPin, Plus, Table2, Trash2 } from 'lucide-react';
import { timetableSlotSchema } from '@edunexus/validators';
import { ACTIONS, DAYS_OF_WEEK, MODULES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { CommonFilterBar } from '@/components/common/Filters';
import { ConfirmDialog, FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { EmptyState, ErrorState } from '@/components/common/EmptyAndErrorState';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';

const PERIOD_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8];

export function TimetablePage() {
  const toast = useToast();
  const { can } = usePermission();
  const canDelete = can(MODULES.TIMETABLE, ACTIONS.DELETE);

  const [slots, setSlots] = useState([]);
  const [meta, setMeta] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('table');

  const query = useListQuery({
    initialFilters: {
      departmentId: '',
      sectionId: '',
      dayOfWeek: '',
      staffId: '',
      periodNumber: '',
    },
    initialSortBy: 'dayOfWeek',
    initialSortOrder: 'asc',
    initialLimit: 15,
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const form = useForm({
    resolver: zodResolver(timetableSlotSchema),
    defaultValues: {
      academicYearId: '',
      departmentId: '',
      courseId: '',
      sectionId: '',
      subjectId: '',
      staffId: '',
      dayOfWeek: 'Monday',
      periodNumber: 1,
      semesterNumber: 3,
      startTime: '09:00',
      endTime: '09:50',
      room: 'CSE-101',
    },
  });

  const modalDepartmentId = form.watch('departmentId');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/sections').catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
      apiClient.get('/staff', { params: { limit: 200 } }).catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/years').catch(() => ({ data: { data: [] } })),
    ]).then(([dRes, cRes, secRes, subRes, stRes, yRes]) => {
      if (!active) return;
      setDepartments(dRes.data.data || []);
      setCourses(cRes.data.data || []);
      setSections(secRes.data.data || []);
      setSubjects(subRes.data.data || []);
      setStaffList(stRes.data.data || []);
      const yrList = yRes.data.data || [];
      setYears(yrList);
      const currentYr = yrList.find((y) => y.isCurrent) || yrList[0];
      if (currentYr) form.setValue('academicYearId', currentYr._id);
    });
    return () => {
      active = false;
    };
  }, []);

  const loadTimetable = useCallback(
    async (signal) => {
      setLoading(true);
      setError('');
      try {
        const params = {
          ...query.queryParams,
          page: viewMode === 'table' ? query.page : 1,
          limit: viewMode === 'table' ? query.limit : 600,
        };
        const res = await apiClient.get('/timetable', { params, signal });
        setSlots(res.data.data || []);
        setMeta(res.data.meta || null);
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        const msg = getErrorMessage(err);
        setError(msg);
        toast.error('Load Failed', msg);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [query.queryParams, query.page, query.limit, viewMode]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadTimetable(controller.signal);
    return () => controller.abort();
  }, [loadTimetable]);

  const filteredSections = useMemo(() => {
    if (!query.filters.departmentId) return sections;
    return sections.filter((s) => String(s.departmentId?._id || s.departmentId) === query.filters.departmentId);
  }, [sections, query.filters.departmentId]);

  const filteredStaffOptions = useMemo(() => {
    if (!query.filters.departmentId) return staffList;
    return staffList.filter((st) => String(st.departmentId?._id || st.departmentId) === query.filters.departmentId);
  }, [staffList, query.filters.departmentId]);

  const modalCourses = useMemo(() => {
    if (!modalDepartmentId) return courses;
    return courses.filter((c) => String(c.departmentId?._id || c.departmentId) === modalDepartmentId);
  }, [courses, modalDepartmentId]);

  const modalSections = useMemo(() => {
    if (!modalDepartmentId) return sections;
    return sections.filter((s) => String(s.departmentId?._id || s.departmentId) === modalDepartmentId);
  }, [sections, modalDepartmentId]);

  const modalSubjects = useMemo(() => {
    if (!modalDepartmentId) return subjects;
    return subjects.filter((sub) => String(sub.departmentId?._id || sub.departmentId) === modalDepartmentId);
  }, [subjects, modalDepartmentId]);

  const modalStaff = useMemo(() => {
    if (!modalDepartmentId) return staffList;
    return staffList.filter((st) => String(st.departmentId?._id || st.departmentId) === modalDepartmentId);
  }, [staffList, modalDepartmentId]);

  const handleCreateSlot = async (values) => {
    try {
      await apiClient.post('/timetable', values);
      toast.success('Slot Scheduled', `${values.dayOfWeek} Period ${values.periodNumber} saved`);
      setDialogOpen(false);
      loadTimetable();
    } catch (err) {
      toast.error('Schedule Conflict / Error', getErrorMessage(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/timetable/${deleteTarget._id}`);
      toast.success('Slot Removed', 'Timetable slot deleted successfully');
      setDeleteTarget(null);
      loadTimetable();
    } catch (err) {
      toast.error('Delete Failed', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        key: 'dayOfWeek',
        label: 'Day & Period',
        sortable: true,
        render: (row) => (
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-white">{row.dayOfWeek}</span>
              <span className="rounded-md bg-[#635BFF]/15 px-2 py-0.5 text-[11px] font-bold text-[#8B5CF6]">
                P{row.periodNumber}
              </span>
            </div>
            <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Clock className="h-3 w-3" /> {row.startTime}–{row.endTime}
            </p>
          </div>
        ),
      },
      {
        key: 'subject',
        label: 'Subject',
        render: (row) => (
          <div className="space-y-0.5 min-w-[200px]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-[#8B5CF6]">{row.subjectId?.code || '-'}</span>
              <StatusBadge status={row.subjectId?.type || 'theory'} />
            </div>
            <p className="font-medium text-sm text-slate-900 dark:text-white leading-snug">
              {row.subjectId?.name || 'Subject'}
            </p>
          </div>
        ),
      },
      {
        key: 'department',
        label: 'Dept & Section',
        render: (row) => (
          <div className="space-y-0.5">
            <p className="font-semibold text-slate-900 dark:text-white">
              Sec {row.sectionId?.name || '-'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {row.departmentId?.code || row.departmentId?.name || '-'} · Sem {row.semesterNumber}
            </p>
          </div>
        ),
      },
      {
        key: 'staff',
        label: 'Faculty',
        render: (row) => (
          <div className="space-y-0.5">
            <p className="font-medium text-slate-900 dark:text-white">{row.staffId?.name || 'Unassigned'}</p>
            {row.staffId?.employeeCode && (
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {row.staffId.employeeCode}
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'room',
        label: 'Room',
        sortable: true,
        render: (row) => (
          <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200/70 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.04] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
            <MapPin className="h-3 w-3 text-[#8B5CF6]" />
            {row.room}
          </span>
        ),
      },
      ...(canDelete
        ? [
            {
              key: 'actions',
              label: 'Actions',
              headerClassName: 'text-right',
              cellClassName: 'text-right',
              render: (row) => (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteTarget(row);
                  }}
                  aria-label={`Delete ${row.dayOfWeek} Period ${row.periodNumber}`}
                  className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              ),
            },
          ]
        : []),
    ],
    [canDelete]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekly Timetable & Room Allocation"
        description="Conflict-free class scheduling across departments, sections, faculty, and classrooms."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Timetable' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[var(--theme-border)] bg-white/50 dark:bg-white/[0.04] p-1">
              <button
                type="button"
                onClick={() => {
                  setViewMode('table');
                  query.setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'gradient-pill text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Table View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'grid'
                    ? 'gradient-pill text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Weekly Grid
              </button>
            </div>
            <PermissionGuard module={MODULES.TIMETABLE} action={ACTIONS.CREATE}>
              <Button onClick={() => setDialogOpen(true)}>
                <Plus className="h-4 w-4" /> Schedule Slot
              </Button>
            </PermissionGuard>
          </div>
        }
      />

      <CommonFilterBar
        query={query}
        searchPlaceholder="Search subject, faculty, section, or room..."
        dateLabel="Created Date"
        limitDisabled={viewMode !== 'table'}
        totalCount={meta?.total ?? slots.length}
        itemLabel="slots"
        sortOptions={[
          { value: 'dayOfWeek', label: 'Weekday' },
          { value: 'periodNumber', label: 'Period #' },
          { value: 'room', label: 'Room' },
          { value: 'semesterNumber', label: 'Semester' },
          { value: 'createdAt', label: 'Created Date' },
        ]}
        filters={[
          {
            key: 'departmentId',
            label: 'Departments',
            colSpan: 'lg:col-span-2',
            cascadeReset: { sectionId: '', staffId: '' },
            options: departments.map((d) => ({ value: d._id, label: d.code ? `${d.code} — ${d.name}` : d.name })),
          },
          {
            key: 'sectionId',
            label: 'Sections',
            colSpan: 'lg:col-span-2',
            options: filteredSections.map((s) => ({ value: s._id, label: `Sec ${s.name}` })),
          },
          {
            key: 'dayOfWeek',
            label: 'Days',
            colSpan: 'lg:col-span-2',
            options: DAYS_OF_WEEK.map((d) => ({ value: d, label: d })),
          },
          {
            key: 'staffId',
            label: 'Faculty',
            colSpan: 'lg:col-span-3',
            options: filteredStaffOptions.map((st) => ({ value: st._id, label: st.name })),
          },
          {
            key: 'periodNumber',
            label: 'Periods',
            colSpan: 'lg:col-span-3',
            options: PERIOD_OPTIONS.map((p) => ({ value: String(p), label: `Period ${p}` })),
          },
        ]}
      />

      {viewMode === 'table' ? (
        <DataTable
          columns={columns}
          data={slots}
          loading={loading}
          error={error}
          onRetry={() => loadTimetable()}
          meta={meta}
          onPageChange={query.setPage}
          sortBy={query.sortBy}
          sortOrder={query.sortOrder}
          onSort={query.onTableSort}
          emptyTitle="No matching timetable slots"
          emptyDescription="Try clearing or adjusting your department, section, day, date range, or search filters."
          emptyActionLabel={query.hasActiveFilters ? 'Reset Filters' : undefined}
          onEmptyAction={query.hasActiveFilters ? query.resetAll : undefined}
        />
      ) : loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <Card>
          <CardContent>
            <ErrorState title="Unable to load timetable" description={error} onRetry={() => loadTimetable()} />
          </CardContent>
        </Card>
      ) : slots.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              title="No matching timetable slots"
              description="Try adjusting your filters or schedule a new slot."
              actionLabel={query.hasActiveFilters ? 'Reset Filters' : undefined}
              onAction={query.hasActiveFilters ? query.resetAll : undefined}
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {(query.filters.dayOfWeek ? [query.filters.dayOfWeek] : DAYS_OF_WEEK).map((day) => {
            const daySlots = slots.filter((s) => s.dayOfWeek === day);
            return (
              <Card key={day} className="flex flex-col">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <CalendarDays className="h-4 w-4 text-[#8B5CF6]" /> {day}
                  </CardTitle>
                  <span className="text-xs font-medium text-slate-400">{daySlots.length} classes</span>
                </CardHeader>
                <CardContent className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No scheduled classes</p>
                  ) : (
                    daySlots.map((slot) => (
                      <div
                        key={slot._id}
                        className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-100/40 dark:bg-white/[0.02] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#8B5CF6]">
                            Period {slot.periodNumber} ({slot.startTime}–{slot.endTime})
                          </span>
                          <PermissionGuard module={MODULES.TIMETABLE} action={ACTIONS.DELETE}>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(slot)}
                              className="text-slate-400 hover:text-rose-400 cursor-pointer"
                              aria-label={`Delete ${slot.dayOfWeek} Period ${slot.periodNumber}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </PermissionGuard>
                        </div>
                        <p className="font-semibold text-sm text-slate-900 dark:text-white">
                          {slot.subjectId?.code} — {slot.subjectId?.name}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {slot.staffId?.name} · Sec {slot.sectionId?.name} · Room {slot.room}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <FormDialog open={dialogOpen} onClose={() => setDialogOpen(false)} title="Schedule Timetable Slot">
        <form onSubmit={form.handleSubmit(handleCreateSlot)} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <Label required>Academic Year</Label>
            <Select {...form.register('academicYearId')} error={form.formState.errors.academicYearId}>
              <option value="">Select Year</option>
              {years.map((y) => (
                <option key={y._id} value={y._id}>
                  {y.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Department</Label>
            <Select
              {...form.register('departmentId', {
                onChange: () => {
                  form.setValue('courseId', '');
                  form.setValue('sectionId', '');
                  form.setValue('subjectId', '');
                  form.setValue('staffId', '');
                },
              })}
              error={form.formState.errors.departmentId}
            >
              <option value="">Select Dept</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.code ? `${d.code} — ${d.name}` : d.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Course</Label>
            <Select {...form.register('courseId')} error={form.formState.errors.courseId}>
              <option value="">Select Course</option>
              {modalCourses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Section</Label>
            <Select {...form.register('sectionId')} error={form.formState.errors.sectionId}>
              <option value="">Select Section</option>
              {modalSections.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Subject</Label>
            <Select {...form.register('subjectId')} error={form.formState.errors.subjectId}>
              <option value="">Select Subject</option>
              {modalSubjects.map((sub) => (
                <option key={sub._id} value={sub._id}>
                  {sub.code} — {sub.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Faculty</Label>
            <Select {...form.register('staffId')} error={form.formState.errors.staffId}>
              <option value="">Select Staff</option>
              {modalStaff.map((st) => (
                <option key={st._id} value={st._id}>
                  {st.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Day</Label>
            <Select {...form.register('dayOfWeek')}>
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label required>Period #</Label>
            <Input type="number" min={1} max={12} {...form.register('periodNumber', { valueAsNumber: true })} />
          </div>
          <div>
            <Label required>Start Time</Label>
            <Input placeholder="09:00" {...form.register('startTime')} />
          </div>
          <div>
            <Label required>End Time</Label>
            <Input placeholder="09:50" {...form.register('endTime')} />
          </div>
          <div>
            <Label required>Room</Label>
            <Input placeholder="CSE-101" {...form.register('room')} />
          </div>
          <div>
            <Label required>Semester #</Label>
            <Input type="number" min={1} max={16} {...form.register('semesterNumber', { valueAsNumber: true })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Check Conflicts & Schedule</Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Delete Timetable Slot"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.dayOfWeek} Period ${deleteTarget.periodNumber} (${deleteTarget.subjectId?.code || 'Subject'} in Room ${deleteTarget.room})?`
            : undefined
        }
        confirmLabel="Remove Slot"
      />
    </div>
  );
}
