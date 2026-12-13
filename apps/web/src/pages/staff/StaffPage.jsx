import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Pencil, Plus, Trash2, UserCheck } from 'lucide-react';
import { staffSchema } from '@edunexus/validators';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { CommonFilterBar } from '@/components/common/Filters';
import { ConfirmDialog, FormDialog } from '@/components/common/Dialogs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';

export function StaffPage() {
  const toast = useToast();
  const [staff, setStaff] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [sections, setSections] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [allocating, setAllocating] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState([]);
  const [selectedSectionIds, setSelectedSectionIds] = useState([]);

  const query = useListQuery({
    initialFilters: { departmentId: '', status: '' },
    initialSortBy: 'createdAt',
    initialSortOrder: 'desc',
    initialLimit: 15,
  });

  const form = useForm({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      roleKey: 'staff',
      designation: 'Assistant Professor',
      qualification: 'M.Tech / Ph.D.',
      experienceYears: 2,
      joiningDate: new Date().toISOString().slice(0, 10),
      maxWeeklyHours: 24,
    },
  });

  useEffect(() => {
    Promise.all([
      apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
      apiClient.get('/academics/sections').catch(() => ({ data: { data: [] } })),
    ]).then(([dRes, subRes, secRes]) => {
      setDepartments(dRes.data?.data || []);
      setSubjects(subRes.data?.data || []);
      setSections(secRes.data?.data || []);
    });
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const stRes = await apiClient.get('/staff', { params: query.queryParams });
      setStaff(stRes.data.data || []);
      setMeta(stRes.data.meta || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query.queryParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      email: '',
      phone: '',
      roleKey: 'staff',
      departmentId: departments[0]?._id || '',
      designation: 'Assistant Professor',
      qualification: 'M.Tech Computer Science',
      experienceYears: 3,
      joiningDate: new Date().toISOString().slice(0, 10),
      maxWeeklyHours: 24,
    });
    setDialogOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    form.reset({
      name: row.name,
      email: row.email,
      phone: row.phone,
      departmentId: row.departmentId?._id || row.departmentId,
      designation: row.designation,
      qualification: row.qualification,
      experienceYears: row.experienceYears,
      joiningDate: row.joiningDate ? new Date(row.joiningDate).toISOString().slice(0, 10) : '',
      maxWeeklyHours: row.maxWeeklyHours,
      status: row.status,
    });
    setDialogOpen(true);
  };

  const openAllocate = (row) => {
    setAllocating(row);
    setSelectedSubjectIds((row.assignedSubjectIds || []).map((s) => s._id || s));
    setSelectedSectionIds((row.assignedSectionIds || []).map((s) => s._id || s));
  };

  const onSubmit = async (values) => {
    try {
      if (editing) {
        await apiClient.put(`/staff/${editing._id}`, values);
        toast.success('Staff Updated', `${values.name} updated`);
      } else {
        await apiClient.post('/staff', values);
        toast.success('Staff Registered', `${values.name} onboarded successfully`);
      }
      setDialogOpen(false);
      loadData();
    } catch (err) {
      toast.error('Save Failed', getErrorMessage(err));
    }
  };

  const saveAllocation = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/staff/${allocating._id}/allocate`, {
        subjectIds: selectedSubjectIds,
        sectionIds: selectedSectionIds,
      });
      toast.success('Workload Allocated', `Updated subjects & sections for ${allocating.name}`);
      setAllocating(null);
      loadData();
    } catch (err) {
      toast.error('Allocation Failed', getErrorMessage(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/staff/${deleteTarget._id}`);
      toast.success('Staff Archived', `${deleteTarget.employeeCode} marked resigned`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error('Action Failed', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Faculty / Staff',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#A78BFA]">
            <UserCheck className="h-4 w-4" />
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">{row.name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{row.employeeCode} · {row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'designation',
      label: 'Department & Role',
      sortable: true,
      render: (row) => (
        <div>
          <p className="text-xs font-medium">{row.departmentId?.name || '-'}</p>
          <p className="text-[11px] text-slate-400">{row.designation}</p>
        </div>
      ),
    },
    {
      key: 'experienceYears',
      label: 'Workload & Joining',
      sortable: true,
      render: (row) => (
        <div className="text-xs">
          <p>{row.assignedSubjectIds?.length || 0} subjects · {row.experienceYears} yrs exp</p>
          {row.joiningDate && <p className="text-[11px] text-slate-400">Joined {formatDate(row.joiningDate)}</p>}
        </div>
      ),
    },
    { key: 'status', label: 'Status', sortable: true, render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <PermissionGuard module={MODULES.STAFF} action={ACTIONS.UPDATE}>
            <Button size="xs" variant="outline" onClick={() => openEdit(row)}>
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Button>
          </PermissionGuard>
          <PermissionGuard module={MODULES.STAFF} action={ACTIONS.ASSIGN}>
            <Button size="xs" variant="secondary" onClick={() => openAllocate(row)}>
              <BookOpen className="h-3.5 w-3.5" /> Allocate
            </Button>
          </PermissionGuard>
          <PermissionGuard module={MODULES.STAFF} action={ACTIONS.DELETE}>
            {row.status === 'active' && (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setDeleteTarget(row)}
                className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                title="Deactivate Staff"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </PermissionGuard>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Faculty Directory"
        description="Onboard faculty, manage qualifications & experience, and allocate subjects and class sections."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Staff' }]}
        actions={
          <PermissionGuard module={MODULES.STAFF} action={ACTIONS.CREATE}>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Register Staff
            </Button>
          </PermissionGuard>
        }
      />

      <CommonFilterBar
        query={query}
        searchPlaceholder="Search staff by name, employee code, designation, or email..."
        dateLabel="Joining Date"
        totalCount={meta?.total}
        itemLabel="faculty"
        sortOptions={[
          { value: 'createdAt', label: 'Created Date' },
          { value: 'joiningDate', label: 'Joining Date' },
          { value: 'name', label: 'Staff Name' },
          { value: 'employeeCode', label: 'Employee Code' },
          { value: 'experienceYears', label: 'Experience' },
          { value: 'status', label: 'Status' },
        ]}
        filters={[
          {
            key: 'departmentId',
            label: 'Department',
            options: departments.map((d) => ({ value: d._id, label: d.code ? `${d.code} — ${d.name}` : d.name })),
          },
          {
            key: 'status',
            label: 'Status',
            options: [
              { value: 'active', label: 'Active' },
              { value: 'on_leave', label: 'On Leave' },
              { value: 'resigned', label: 'Resigned' },
              { value: 'retired', label: 'Retired' },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={staff}
        loading={loading}
        error={error}
        onRetry={loadData}
        meta={meta}
        onPageChange={query.setPage}
        sortBy={query.sortBy}
        sortOrder={query.sortOrder}
        onSort={query.onTableSort}
        emptyTitle="No staff profiles matched"
        emptyDescription="Try clearing or adjusting your department, status, joining date, or search filters."
        emptyActionLabel={query.hasActiveFilters ? 'Reset Filters' : undefined}
        onEmptyAction={query.hasActiveFilters ? query.resetAll : undefined}
      />

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? `Edit Staff — ${editing.employeeCode}` : 'Register Faculty / Staff'}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><Label required>Full Name</Label><Input {...form.register('name')} /></div>
          <div><Label required>Email</Label><Input type="email" {...form.register('email')} /></div>
          <div><Label required>Phone</Label><Input {...form.register('phone')} /></div>
          {!editing && (
            <div>
              <Label required>Role</Label>
              <Select {...form.register('roleKey')}>
                <option value="staff">Staff / Faculty</option>
                <option value="hod">HOD</option>
                <option value="sub_admin">Sub Admin</option>
              </Select>
            </div>
          )}
          <div>
            <Label required>Department</Label>
            <Select {...form.register('departmentId')}>
              <option value="">Select Department</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </div>
          <div><Label required>Designation</Label><Input {...form.register('designation')} /></div>
          <div><Label required>Qualification</Label><Input {...form.register('qualification')} /></div>
          <div><Label>Experience (Years)</Label><Input type="number" {...form.register('experienceYears')} /></div>
          <div><Label required>Joining Date</Label><Input type="date" {...form.register('joiningDate')} /></div>
          <div><Label>Max Weekly Hours</Label><Input type="number" {...form.register('maxWeeklyHours')} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Update Staff' : 'Register Staff'}</Button>
          </div>
        </form>
      </FormDialog>

      <FormDialog
        open={Boolean(allocating)}
        onClose={() => setAllocating(null)}
        title={`Allocate Workload — ${allocating?.name || ''}`}
      >
        <form onSubmit={saveAllocation} className="space-y-4">
          <div>
            <Label>Assigned Subjects</Label>
            <div className="max-h-40 overflow-y-auto rounded-xl border border-white/10 p-3 space-y-2">
              {subjects.map((sub) => (
                <label key={sub._id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedSubjectIds.includes(sub._id)}
                    onChange={() =>
                      setSelectedSubjectIds((prev) =>
                        prev.includes(sub._id) ? prev.filter((i) => i !== sub._id) : [...prev, sub._id]
                      )
                    }
                    className="accent-[#635BFF]"
                  />
                  <span>{sub.code} — {sub.name}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label>Assigned Sections</Label>
            <div className="max-h-32 overflow-y-auto rounded-xl border border-white/10 p-3 space-y-2">
              {sections.map((sec) => (
                <label key={sec._id} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedSectionIds.includes(sec._id)}
                    onChange={() =>
                      setSelectedSectionIds((prev) =>
                        prev.includes(sec._id) ? prev.filter((i) => i !== sec._id) : [...prev, sec._id]
                      )
                    }
                    className="accent-[#635BFF]"
                  />
                  <span>{sec.name} ({sec.courseId?.code})</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAllocating(null)}>Cancel</Button>
            <Button type="submit">Save Workload</Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Deactivate Staff Profile"
        description={
          deleteTarget
            ? `Archive ${deleteTarget.name} (${deleteTarget.employeeCode}) and deactivate login access? Existing academic records remain intact.`
            : undefined
        }
        confirmLabel="Deactivate"
      />
    </div>
  );
}
