import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import { studentSchema } from '@edunexus/validators';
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
import { ExportButton } from '@/components/common/ExportAndUpload';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';

export function StudentsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [students, setStudents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [years, setYears] = useState([]);
  const [sections, setSections] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const query = useListQuery({
    initialSearch: searchParams.get('search') || '',
    initialFilters: { departmentId: '', courseId: '', status: '' },
    initialSortBy: 'createdAt',
    initialSortOrder: 'desc',
    initialLimit: 15,
  });

  const form = useForm({
    resolver: zodResolver(studentSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      gender: 'male',
      dateOfBirth: '2005-01-15',
      bloodGroup: 'O+',
      semesterNumber: 1,
      guardian: { name: '', relation: 'Father', phone: '', email: '', occupation: '' },
      address: { street: '', city: '', state: '', postalCode: '', country: 'India' },
    },
  });

  useEffect(() => {
    Promise.all([
      apiClient.get('/academics/departments', { params: { limit: 100 } }),
      apiClient.get('/academics/courses', { params: { limit: 100 } }),
      apiClient.get('/academics/years'),
      apiClient.get('/academics/sections'),
    ])
      .then(([dRes, cRes, yRes, sRes]) => {
        setDepartments(dRes.data.data || []);
        setCourses(cRes.data.data || []);
        setYears(yRes.data.data || []);
        setSections(sRes.data.data || []);
      })
      .catch(() => {});
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/students', { params: query.queryParams });
      setStudents(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query.queryParams]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      email: '',
      phone: '',
      gender: 'male',
      dateOfBirth: '2005-05-10',
      bloodGroup: 'O+',
      departmentId: departments[0]?._id || '',
      courseId: courses[0]?._id || '',
      academicYearId: years.find((y) => y.isCurrent)?._id || years[0]?._id || '',
      sectionId: sections[0]?._id || '',
      semesterNumber: 1,
      guardian: { name: '', relation: 'Father', phone: '', email: '', occupation: '' },
      address: { street: '', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001', country: 'India' },
    });
    setDialogOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    form.reset({
      name: row.name,
      email: row.email,
      phone: row.phone,
      gender: row.gender || 'male',
      dateOfBirth: row.dateOfBirth ? new Date(row.dateOfBirth).toISOString().slice(0, 10) : '2005-01-01',
      bloodGroup: row.bloodGroup || '',
      departmentId: row.departmentId?._id || row.departmentId,
      courseId: row.courseId?._id || row.courseId,
      academicYearId: row.academicYearId?._id || row.academicYearId,
      sectionId: row.sectionId?._id || row.sectionId || '',
      semesterNumber: row.semesterNumber || 1,
      guardian: row.guardian || { name: '', relation: 'Father', phone: '' },
      address: row.address || { street: '', city: '', state: '', postalCode: '', country: 'India' },
      status: row.status,
    });
    setDialogOpen(true);
  };

  const onSubmit = async (values) => {
    try {
      if (editing) {
        await apiClient.put(`/students/${editing._id}`, values);
        toast.success('Student Updated', `${values.name} profile updated`);
      } else {
        const res = await apiClient.post('/students', values);
        toast.success('Admission Complete', res.data.message);
      }
      setDialogOpen(false);
      loadStudents();
    } catch (err) {
      toast.error('Operation Failed', getErrorMessage(err));
    }
  };

  const handlePromote = async (row) => {
    try {
      const res = await apiClient.post(`/students/${row._id}/promote`, {
        semesterNumber: Number(row.semesterNumber) + 1,
      });
      toast.success('Promoted', res.data.message);
      loadStudents();
    } catch (err) {
      toast.error('Promotion Failed', getErrorMessage(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/students/${deleteTarget._id}`);
      toast.success('Student Archived', `${deleteTarget.admissionNumber} archived safely`);
      setDeleteTarget(null);
      loadStudents();
    } catch (err) {
      toast.error('Archive Failed', getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async (format) => {
    try {
      const res = await apiClient.get('/reports/export', {
        params: { type: 'students', format },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `edunexus_students.${format === 'excel' ? 'xlsx' : format}`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Export Failed', getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Student',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#635BFF]/15 text-[#8B5CF6] font-bold text-xs">
            {row.name?.charAt(0)}
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">{row.name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'admissionNumber',
      label: 'Admission ID',
      sortable: true,
      render: (row) => (
        <div>
          <span className="font-mono text-xs font-semibold">{row.admissionNumber}</span>
          {row.admissionDate && (
            <p className="text-[11px] text-slate-400">{formatDate(row.admissionDate)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department / Course',
      render: (row) => (
        <div>
          <p className="text-xs font-medium">{row.departmentId?.name || '-'}</p>
          <p className="text-[11px] text-slate-400">
            {row.courseId?.code || ''} · Sem {row.semesterNumber}{' '}
            {row.sectionId?.name ? `(${row.sectionId.name})` : ''}
          </p>
        </div>
      ),
    },
    { key: 'status', label: 'Status', sortable: true, render: (row) => <StatusBadge status={row.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="xs" variant="outline" onClick={() => navigate(`/students/${row._id}`)}>
            <Eye className="h-3.5 w-3.5" /> View
          </Button>
          <PermissionGuard module={MODULES.STUDENTS} action={ACTIONS.UPDATE}>
            <Button size="xs" variant="ghost" onClick={() => openEdit(row)} title="Edit Student">
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            {row.status === 'active' && (
              <Button size="xs" variant="ghost" title="Promote Semester" onClick={() => handlePromote(row)}>
                <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              </Button>
            )}
          </PermissionGuard>
          <PermissionGuard module={MODULES.STUDENTS} action={ACTIONS.DELETE}>
            {row.status !== 'dropped' && (
              <Button
                size="xs"
                variant="ghost"
                title="Archive Student"
                onClick={() => setDeleteTarget(row)}
                className="text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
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
        title="Student Management"
        description="Manage student admissions, academic enrollments, promotions, transfers, alumni, and digital QR ID cards."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Students' }]}
        actions={
          <>
            <PermissionGuard module={MODULES.REPORTS} action={ACTIONS.EXPORT}>
              <ExportButton onExport={handleExport} />
            </PermissionGuard>
            <PermissionGuard module={MODULES.STUDENTS} action={ACTIONS.CREATE}>
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" /> New Admission
              </Button>
            </PermissionGuard>
          </>
        }
      />

      <CommonFilterBar
        query={query}
        searchPlaceholder="Search by name, admission ID, roll no, or email..."
        dateLabel="Admission Date"
        totalCount={meta?.total}
        itemLabel="students"
        sortOptions={[
          { value: 'createdAt', label: 'Created Date' },
          { value: 'admissionDate', label: 'Admission Date' },
          { value: 'name', label: 'Student Name' },
          { value: 'admissionNumber', label: 'Admission ID' },
          { value: 'semesterNumber', label: 'Semester' },
          { value: 'status', label: 'Status' },
        ]}
        filters={[
          {
            key: 'departmentId',
            label: 'Department',
            colSpan: 'lg:col-span-2',
            options: departments.map((d) => ({ value: d._id, label: d.code ? `${d.code} — ${d.name}` : d.name })),
          },
          {
            key: 'courseId',
            label: 'Course',
            colSpan: 'lg:col-span-2',
            options: courses.map((c) => ({ value: c._id, label: c.code || c.name })),
          },
          {
            key: 'status',
            label: 'Status',
            colSpan: 'lg:col-span-2',
            options: [
              { value: 'active', label: 'Active' },
              { value: 'promoted', label: 'Promoted' },
              { value: 'transferred', label: 'Transferred' },
              { value: 'alumni', label: 'Alumni' },
              { value: 'dropped', label: 'Archived' },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={students}
        loading={loading}
        error={error}
        onRetry={loadStudents}
        meta={meta}
        onPageChange={query.setPage}
        sortBy={query.sortBy}
        sortOrder={query.sortOrder}
        onSort={query.onTableSort}
        onRowClick={(row) => navigate(`/students/${row._id}`)}
        emptyTitle="No students matched"
        emptyDescription="Try clearing or adjusting your department, status, date range, or search filters."
        emptyActionLabel={query.hasActiveFilters ? 'Reset Filters' : undefined}
        onEmptyAction={query.hasActiveFilters ? query.resetAll : undefined}
      />

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? `Edit Student — ${editing.admissionNumber}` : 'New Student Admission'}
        description="Creates an official student profile, enrollment record, and portal login credentials."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div><Label required>Full Name</Label><Input {...form.register('name')} /></div>
            <div><Label required>Email</Label><Input type="email" {...form.register('email')} /></div>
            <div><Label required>Phone</Label><Input {...form.register('phone')} /></div>
            <div>
              <Label required>Gender</Label>
              <Select {...form.register('gender')}>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </Select>
            </div>
            <div><Label required>Date of Birth</Label><Input type="date" {...form.register('dateOfBirth')} /></div>
            <div><Label>Blood Group</Label><Input placeholder="O+" {...form.register('bloodGroup')} /></div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 border-t border-white/10 pt-4">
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
                {courses.map((c) => <option key={c._id} value={c._id}>{c.code} - {c.name}</option>)}
              </Select>
            </div>
            <div>
              <Label required>Academic Year</Label>
              <Select {...form.register('academicYearId')}>
                <option value="">Select Year</option>
                {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
              </Select>
            </div>
            <div>
              <Label>Section</Label>
              <Select {...form.register('sectionId')}>
                <option value="">Unassigned</option>
                {sections.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 border-t border-white/10 pt-4">
            <div><Label required>Guardian Name</Label><Input {...form.register('guardian.name')} /></div>
            <div><Label required>Relation</Label><Input {...form.register('guardian.relation')} /></div>
            <div><Label required>Guardian Phone</Label><Input {...form.register('guardian.phone')} /></div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 border-t border-white/10 pt-4">
            <div className="sm:col-span-2"><Label required>Street Address</Label><Input {...form.register('address.street')} /></div>
            <div><Label required>City</Label><Input {...form.register('address.city')} /></div>
            <div><Label required>State</Label><Input {...form.register('address.state')} /></div>
            <div><Label required>Postal Code</Label><Input {...form.register('address.postalCode')} /></div>
            <div><Label required>Semester #</Label><Input type="number" {...form.register('semesterNumber')} /></div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit">{editing ? 'Update Student' : 'Admit Student'}</Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Archive Student Record"
        description={
          deleteTarget
            ? `Archive ${deleteTarget.name} (${deleteTarget.admissionNumber}) and deactivate portal access? Attendance, marks, and payment history remain preserved.`
            : undefined
        }
        confirmLabel="Archive Student"
      />
    </div>
  );
}
