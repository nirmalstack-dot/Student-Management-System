import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Pencil, Plus, UserCheck } from 'lucide-react';
import { departmentSchema } from '@edunexus/validators';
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
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';

export function DepartmentsPage() {
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [hodUsers, setHodUsers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const form = useForm({
    resolver: zodResolver(departmentSchema),
    defaultValues: { name: '', code: '', description: '', hodId: '', status: 'active' },
  });

  const loadDepartments = async () => {
    setLoading(true);
    setError(null);
    try {
      const [deptRes, usersRes] = await Promise.all([
        apiClient.get('/academics/departments', { params: { page, limit: 15, search } }),
        apiClient.get('/rbac/users', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      ]);
      setDepartments(deptRes.data.data || []);
      setMeta(deptRes.data.meta || null);
      setHodUsers(
        (usersRes.data?.data || []).filter((u) => ['hod', 'staff'].includes(u.roleKey))
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, [page, search]);

  const openCreate = () => {
    setEditing(null);
    form.reset({ name: '', code: '', description: '', hodId: '', status: 'active' });
    setDialogOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    form.reset({
      name: row.name,
      code: row.code,
      description: row.description || '',
      hodId: row.hodId?._id || '',
      status: row.status || 'active',
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values) => {
    try {
      if (editing) {
        await apiClient.put(`/academics/departments/${editing._id}`, values);
        toast.success('Department Updated', `${values.name} updated`);
      } else {
        await apiClient.post('/academics/departments', values);
        toast.success('Department Created', `${values.name} added`);
      }
      setDialogOpen(false);
      loadDepartments();
    } catch (err) {
      toast.error('Operation Failed', getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Department',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#635BFF]/15 text-[#8B5CF6]">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">{row.name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{row.code}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'hod',
      label: 'Head of Department',
      render: (row) =>
        row.hodId ? (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
            <UserCheck className="h-3.5 w-3.5" />
            {row.hodId.name}
          </div>
        ) : (
          <span className="text-xs text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'description',
      label: 'Description',
      render: (row) => (
        <span className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
          {row.description || '-'}
        </span>
      ),
    },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <PermissionGuard module={MODULES.DEPARTMENTS} action={ACTIONS.UPDATE}>
          <Button size="xs" variant="outline" onClick={() => openEdit(row)}>
            <Pencil className="h-3.5 w-3.5" /> Edit / HOD
          </Button>
        </PermissionGuard>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        description="Manage academic departments and Head of Department (HOD) assignments."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Departments' }]}
        actions={
          <PermissionGuard module={MODULES.DEPARTMENTS} action={ACTIONS.CREATE}>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Add Department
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
        placeholder="Search departments by name or code..."
      />

      <DataTable
        columns={columns}
        data={departments}
        loading={loading}
        error={error}
        onRetry={loadDepartments}
        meta={meta}
        onPageChange={setPage}
      />

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? 'Edit Department & HOD' : 'Create Department'}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label required>Department Name</Label>
              <Input placeholder="Computer Science" {...form.register('name')} />
            </div>
            <div>
              <Label required>Department Code</Label>
              <Input placeholder="CSE" {...form.register('code')} />
            </div>
          </div>
          <div>
            <Label>Assign Head of Department (HOD)</Label>
            <Select {...form.register('hodId')}>
              <option value="">-- Select HOD (Optional) --</option>
              {hodUsers.map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea placeholder="Department overview..." {...form.register('description')} />
          </div>
          <div>
            <Label>Status</Label>
            <Select {...form.register('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Update Department' : 'Create Department'}</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
