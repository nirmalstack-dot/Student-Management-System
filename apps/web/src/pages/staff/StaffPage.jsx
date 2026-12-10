import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen, Plus, Pencil, UserCheck } from 'lucide-react';
import { staffSchema } from '@edunexus/validators';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { SearchFilter } from '@/components/common/Filters';
import { FormDialog } from '@/components/common/Dialogs';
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
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [allocating, setAllocating] = useState(null);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState([]);
  const [selectedSectionIds, setSelectedSectionIds] = useState([]);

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

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [stRes, dRes, subRes, secRes] = await Promise.all([
        apiClient.get('/staff', { params: { page, limit: 15, search } }),
        apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/sections').catch(() => ({ data: { data: [] } })),
      ]);
      setStaff(stRes.data.data || []);
      setMeta(stRes.data.meta || null);
      setDepartments(dRes.data?.data || []);
      setSubjects(subRes.data?.data || []);
      setSections(secRes.data?.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [page, search]);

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

  const columns = [
    {
      key: 'name',
      label: 'Faculty / Staff',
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
      key: 'department',
      label: 'Department & Role',
      render: (row) => (
        <div>
          <p className="text-xs font-medium">{row.departmentId?.name || '-'}</p>
          <p className="text-[11px] text-slate-400">{row.designation}</p>
        </div>
      ),
    },
    {
      key: 'workload',
      label: 'Subjects & Workload',
      render: (row) => (
        <span className="text-xs">
          {row.assignedSubjectIds?.length || 0} subjects · {row.experienceYears} yrs exp
        </span>
      ),
    },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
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

      <SearchFilter
        value={search}
        onChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Search staff by name, employee code, or designation..."
      />

      <DataTable
        columns={columns}
        data={staff}
        loading={loading}
        error={error}
        onRetry={loadData}
        meta={meta}
        onPageChange={setPage}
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
    </div>
  );
}
