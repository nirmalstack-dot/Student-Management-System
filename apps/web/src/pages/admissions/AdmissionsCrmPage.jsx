import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Award, CheckCircle2, FileCheck2, Plus, TrendingUp, UserPlus } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { admissionApplicationSchema } from '@edunexus/validators';
import { ACTIONS, ADMISSION_STAGES, MODULES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { DataTable } from '@/components/common/DataTable';
import { CommonFilterBar } from '@/components/common/Filters';
import { FormDialog } from '@/components/common/Dialogs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function AdmissionsCrmPage() {
  const toast = useToast();
  const { activeTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('pipeline');
  const [applications, setApplications] = useState([]);
  const [meritList, setMeritList] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [years, setYears] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const query = useListQuery({
    initialFilters: { stage: '', departmentId: '', leadSource: '' },
    initialSortBy: 'createdAt',
    initialSortOrder: 'desc',
    initialLimit: 12,
  });

  const form = useForm({
    resolver: zodResolver(admissionApplicationSchema),
    defaultValues: {
      gender: 'male',
      leadSource: 'website',
      qualifyingPercentage: 85,
      entranceScore: 80,
      city: 'Bengaluru',
      state: 'Karnataka',
    },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [appRes, anaRes, meritRes, dRes, cRes, yRes] = await Promise.all([
        apiClient.get('/admissions', { params: query.queryParams }),
        apiClient.get('/admissions/analytics'),
        apiClient.get('/admissions/merit-list'),
        apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/years').catch(() => ({ data: { data: [] } })),
      ]);
      setApplications(appRes.data.data || []);
      setMeta(appRes.data.meta || null);
      setAnalytics(anaRes.data.data || null);
      setMeritList(meritRes.data.data || []);
      setDepartments(dRes.data.data || []);
      setCourses(cRes.data.data || []);
      setYears(yRes.data.data || []);
    } catch (err) {
      toast.error('Failed to load admissions', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query.queryParams]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (values) => {
    try {
      const res = await apiClient.post('/admissions', values);
      toast.success('Application Logged', res.data.message);
      setDialogOpen(false);
      form.reset();
      loadData();
    } catch (err) {
      toast.error('Submission Failed', getErrorMessage(err));
    }
  };

  const handleStageUpdate = async (row, nextStage, documentVerified) => {
    try {
      await apiClient.patch(`/admissions/${row._id}/stage`, {
        stage: nextStage,
        ...(typeof documentVerified === 'boolean' ? { documentVerified } : {}),
      });
      toast.success('Pipeline Updated', `${row.applicationNumber} moved to ${nextStage.replace('_', ' ')}`);
      loadData();
    } catch (err) {
      toast.error('Update Failed', getErrorMessage(err));
    }
  };

  const handleConfirmAdmission = async (row) => {
    try {
      const res = await apiClient.post(`/admissions/${row._id}/confirm`);
      toast.success('Admission Confirmed', res.data.message);
      loadData();
    } catch (err) {
      toast.error('Confirmation Failed', getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'applicantName',
      label: 'Applicant',
      sortable: true,
      render: (r) => (
        <div>
          <p className="font-semibold text-[var(--theme-text)]">{r.applicantName}</p>
          <p className="text-xs text-[var(--theme-text-muted)] font-mono">
            {r.applicationNumber} · {r.email}
          </p>
        </div>
      ),
    },
    {
      key: 'course',
      label: 'Program & Source',
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium">{r.courseId?.code || '-'} ({r.departmentId?.code || '-'})</p>
          <p className="text-[var(--theme-text-muted)] capitalize">Lead: {r.leadSource.replace('_', ' ')}</p>
        </div>
      ),
    },
    {
      key: 'meritScore',
      label: 'Merit Score',
      sortable: true,
      render: (r) => (
        <span className="font-bold text-[var(--theme-accent)]">{r.meritScore}%</span>
      ),
    },
    {
      key: 'stage',
      label: 'Stage',
      sortable: true,
      render: (r) => <StatusBadge status={r.stage} />,
    },
    {
      key: 'actions',
      label: 'Workflow Actions',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {r.stage !== 'confirmed' && r.stage !== 'rejected' && (
            <PermissionGuard module={MODULES.ADMISSIONS} action={ACTIONS.UPDATE}>
              {!r.documentVerified && (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => handleStageUpdate(r, ADMISSION_STAGES.MERIT_LISTED, true)}
                >
                  <FileCheck2 className="h-3.5 w-3.5" /> Verify & Merit
                </Button>
              )}
              {r.documentVerified && (
                <PermissionGuard module={MODULES.ADMISSIONS} action={ACTIONS.APPROVE}>
                  <Button size="xs" variant="success" onClick={() => handleConfirmAdmission(r)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Admission
                  </Button>
                </PermissionGuard>
              )}
            </PermissionGuard>
          )}
        </div>
      ),
    },
  ];

  const meritCols = [
    { key: 'meritRank', label: 'Rank', render: (r) => <span className="font-bold text-[var(--theme-primary)]">#{r.meritRank}</span> },
    { key: 'applicantName', label: 'Candidate', render: (r) => `${r.applicantName} (${r.applicationNumber})` },
    { key: 'course', label: 'Course', render: (r) => r.courseId?.name || '-' },
    { key: 'qualifyingPercentage', label: 'Qualifying %', render: (r) => `${r.qualifyingPercentage}%` },
    { key: 'meritScore', label: 'Merit Index', render: (r) => <span className="font-bold text-emerald-400">{r.meritScore}</span> },
    { key: 'stage', label: 'Status', render: (r) => <StatusBadge status={r.stage} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admission CRM & Merit Pipeline"
        description="Manage admission enquiries, lead tracking, document verification, merit lists, and student onboarding."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Admission CRM' }]}
        actions={
          <PermissionGuard module={MODULES.ADMISSIONS} action={ACTIONS.CREATE}>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4" /> New Application / Lead
            </Button>
          </PermissionGuard>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Leads & Apps" value={analytics?.totalApplications ?? 0} icon={UserPlus} accent="indigo" />
        <StatCard title="Confirmed Admissions" value={analytics?.confirmedCount ?? 0} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Conversion Rate" value={`${analytics?.conversionRate ?? 0}%`} icon={TrendingUp} accent="purple" />
        <StatCard title="Avg Merit Score" value={`${analytics?.avgMeritScore ?? 0}%`} icon={Award} accent="blue" />
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'pipeline', label: 'Application Pipeline', icon: UserPlus, count: applications.length },
          { value: 'merit', label: 'Merit List', icon: Award, count: meritList.length },
          { value: 'analytics', label: 'CRM Funnel Analytics', icon: TrendingUp },
        ]}
      />

      {activeTab === 'pipeline' && (
        <div className="space-y-4">
          <CommonFilterBar
            query={query}
            searchPlaceholder="Search applicants by name, app #, or email..."
            dateLabel="Applied Date"
            totalCount={meta?.total}
            itemLabel="applications"
            sortOptions={[
              { value: 'createdAt', label: 'Applied Date' },
              { value: 'meritScore', label: 'Merit Score' },
              { value: 'applicantName', label: 'Applicant Name' },
              { value: 'stage', label: 'Stage' },
            ]}
            filters={[
              {
                key: 'stage',
                label: 'Stages',
                colSpan: 'lg:col-span-2',
                options: Object.values(ADMISSION_STAGES).map((s) => ({
                  value: s,
                  label: s.replace('_', ' ').toUpperCase(),
                })),
              },
              {
                key: 'departmentId',
                label: 'Departments',
                colSpan: 'lg:col-span-2',
                options: departments.map((d) => ({ value: d._id, label: d.code || d.name })),
              },
              {
                key: 'leadSource',
                label: 'Lead Sources',
                colSpan: 'lg:col-span-2',
                options: [
                  { value: 'website', label: 'Website' },
                  { value: 'walk_in', label: 'Walk-In' },
                  { value: 'referral', label: 'Referral' },
                  { value: 'counselor', label: 'Counselor' },
                  { value: 'campaign', label: 'Campaign' },
                ],
              },
            ]}
          />
          <DataTable
            columns={columns}
            data={applications}
            loading={loading}
            meta={meta}
            onPageChange={query.setPage}
            sortBy={query.sortBy}
            sortOrder={query.sortOrder}
            onSort={query.onTableSort}
            emptyTitle="No admission applications matched"
            emptyDescription="Adjust your search, pipeline stage, department, or date range."
            emptyActionLabel={query.hasActiveFilters ? 'Reset Filters' : undefined}
            onEmptyAction={query.hasActiveFilters ? query.resetAll : undefined}
          />
        </div>
      )}

      {activeTab === 'merit' && (
        <DataTable columns={meritCols} data={meritList} loading={loading} />
      )}

      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Pipeline Funnel by Stage</CardTitle></CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics?.byStage || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="stage" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderRadius: 12 }} />
                  <Bar dataKey="count" fill={activeTheme.colors.primary} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Leads by Acquisition Source</CardTitle></CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics?.bySource || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="source" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderRadius: 12 }} />
                  <Bar dataKey="count" fill={activeTheme.colors.accent} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      <FormDialog open={dialogOpen} onClose={() => setDialogOpen(false)} title="Create Admission Application / Enquiry" maxWidth="max-w-2xl">
        <form onSubmit={form.handleSubmit(handleCreate)} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div><Label required>Applicant Name</Label><Input {...form.register('applicantName')} /></div>
          <div><Label required>Email</Label><Input type="email" {...form.register('email')} /></div>
          <div><Label required>Phone</Label><Input {...form.register('phone')} /></div>
          <div><Label required>Date of Birth</Label><Input type="date" {...form.register('dateOfBirth')} /></div>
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
          <div>
            <Label required>Lead Source</Label>
            <Select {...form.register('leadSource')}>
              <option value="website">Website</option>
              <option value="walk_in">Walk-in</option>
              <option value="referral">Referral</option>
              <option value="counselor">Counselor</option>
              <option value="campaign">Campaign</option>
            </Select>
          </div>
          <div><Label required>Qualifying %</Label><Input type="number" step="0.1" {...form.register('qualifyingPercentage')} /></div>
          <div><Label>Entrance Score</Label><Input type="number" step="0.1" {...form.register('entranceScore')} /></div>
          <div><Label required>Guardian Name</Label><Input {...form.register('guardianName')} /></div>
          <div><Label required>Guardian Phone</Label><Input {...form.register('guardianPhone')} /></div>
          <div className="sm:col-span-2"><Label>Notes</Label><Textarea {...form.register('notes')} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit">Submit Application</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
