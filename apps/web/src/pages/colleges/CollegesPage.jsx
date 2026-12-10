import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Plus, Pencil } from 'lucide-react';
import { collegeSchema } from '@edunexus/validators';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { SearchFilter } from '@/components/common/Filters';
import { FormDialog } from '@/components/common/Dialogs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';

export function CollegesPage() {
  const toast = useToast();
  const [colleges, setColleges] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const form = useForm({
    resolver: zodResolver(collegeSchema),
    defaultValues: {
      name: '',
      code: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      state: '',
      website: '',
      status: 'active',
    },
  });

  const loadColleges = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/colleges', { params: { page, limit: 10, search } });
      setColleges(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadColleges();
  }, [page, search]);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      code: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      state: '',
      website: '',
      status: 'active',
    });
    setDialogOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    form.reset({
      name: row.name,
      code: row.code,
      email: row.email,
      phone: row.phone,
      address: row.address,
      city: row.city,
      state: row.state,
      website: row.website || '',
      status: row.status || 'active',
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values) => {
    try {
      if (editing) {
        await apiClient.put(`/colleges/${editing._id}`, values);
        toast.success('College Updated', `${values.name} updated successfully`);
      } else {
        await apiClient.post('/colleges', values);
        toast.success('College Created', `${values.name} registered successfully`);
      }
      setDialogOpen(false);
      loadColleges();
    } catch (err) {
      toast.error('Action Failed', getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Institution',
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
    { key: 'email', label: 'Contact Email' },
    { key: 'city', label: 'Location', render: (row) => `${row.city}, ${row.state}` },
    { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <Button size="xs" variant="outline" onClick={() => openEdit(row)}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Colleges & Institutions"
        description="Super Admin multi-campus institution directory and configuration."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Colleges' }]}
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Register College
          </Button>
        }
      />

      <SearchFilter
        value={search}
        onChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Search colleges by name, code, or city..."
      />

      <DataTable
        columns={columns}
        data={colleges}
        loading={loading}
        error={error}
        onRetry={loadColleges}
        meta={meta}
        onPageChange={setPage}
      />

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? 'Edit College' : 'Register New College'}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <Label required>College Name</Label>
            <Input {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="mt-1 text-xs text-rose-400">{form.formState.errors.name.message}</p>
            )}
          </div>
          <div>
            <Label required>College Code</Label>
            <Input {...form.register('code')} />
          </div>
          <div>
            <Label required>Status</Label>
            <Select {...form.register('status')}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
          <div>
            <Label required>Email</Label>
            <Input type="email" {...form.register('email')} />
          </div>
          <div>
            <Label required>Phone</Label>
            <Input {...form.register('phone')} />
          </div>
          <div className="sm:col-span-2">
            <Label required>Address</Label>
            <Input {...form.register('address')} />
          </div>
          <div>
            <Label required>City</Label>
            <Input {...form.register('city')} />
          </div>
          <div>
            <Label required>State</Label>
            <Input {...form.register('state')} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Register College'}</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
