import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Pencil, Plus, Trash2, UserCheck } from 'lucide-react';
import { departmentSchema } from '@edunexus/validators';
import { ACTIONS, MODULES } from '@edunexus/constants';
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
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';

export function DepartmentsPage() {
  const toast = useToast();
  const [departments, setDepartments] = useState([]);
  const [hodUsers, setHodUsers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const query = useListQuery({
    initialFilters: { status: '' },
    initialSortBy: 'name',
    initialSortOrder: 'asc',
    initialLimit: 15,
  });

  const form = useForm({
    resolver: zodResolver(departmentSchema),
    defaultValues: { name: '', code: '', description: '', hodId: '', status: 'active' },
  });

  useEffect(() => {
    apiClient
      .get('/rbac/users', { params: { limit: 100 } })
      .then((res) => setHodUsers((res.data?.data || []).filter((u) => ['hod', 'staff'].includes(u.roleKey))))
      .catch(() => {});
  }, []);

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const deptRes = await apiClient.get('/academics/departments', { params: query.queryParams });
      setDepartments(deptRes.data.data || []);
      setMeta(deptRes.data.meta || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query.queryParams]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/academics/departments/${deleteTarget._id}`);
      toast.success('Department Deactivated', `${deleteTarget.code} marked inactive`);
      setDeleteTarget(null);
      loadDepartments();
    } catch (err) {
      toast.error('Action Failed', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Department',
      sortable: true,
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
    { key: 'status', label: 'Status', sortable: true, render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <PermissionGuard module={MODULES.DEPARTMENTS} action={ACTIONS.UPDATE}>
            <Button size="xs" variant="outline" onClick={() => openEdit(row)}>
              <Pencil className="h-3.5 w-3.5" /> Edit / HOD
            </Button>
          </PermissionGuard>
          <PermissionGuard module={MODULES.DEPARTMENTS} action={ACTIONS.DELETE}>
            {row.status === 'active' && (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => setDeleteTarget(row)}
                className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                title="Deactivate Department"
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

      <CommonFilterBar
        query={query}
        searchPlaceholder="Search departments by name, code, or description..."
        dateLabel="Created"
        totalCount={meta?.total}
        itemLabel="departments"
        sortOptions={[
          { value: 'name', label: 'Department Name' },
          { value: 'code', label: 'Code' },
          { value: 'status', label: 'Status' },
          { value: 'createdAt', label: 'Created Date' },
        ]}
        filters={[
          {
            key: 'status',
            label: 'Status',
            options: [
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={departments}
        loading={loading}
        error={error}
        onRetry={loadDepartments}
        meta={meta}
        onPageChange={query.setPage}
        sortBy={query.sortBy}
        sortOrder={query.sortOrder}
        onSort={query.onTableSort}
        emptyTitle="No departments matched"
        emptyDescription="Adjust your search, status, or date filters."
        emptyActionLabel={query.hasActiveFilters ? 'Reset Filters' : undefined}
        onEmptyAction={query.hasActiveFilters ? query.resetAll : undefined}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Deactivate Department"
        description={
          deleteTarget
            ? `Mark ${deleteTarget.name} (${deleteTarget.code}) as inactive? Historical records remain intact.`
            : undefined
        }
        confirmLabel="Deactivate"
      />
    </div>
  );
}
