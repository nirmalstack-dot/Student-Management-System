import { useEffect, useState } from 'react';
import { Award, Briefcase, Building2, Download, Plus, Users } from 'lucide-react';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { DataTable } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { FileUploader } from '@/components/common/ExportAndUpload';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function PlacementPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);

  const [activeTab, setActiveTab] = useState('jobs');
  const [data, setData] = useState({ companies: [], jobs: [], applications: [], analytics: {} });
  const [jobModal, setJobModal] = useState(false);
  const [applyModal, setApplyModal] = useState(null);
  const [resumeFile, setResumeFile] = useState(null);
  const [jobForm, setJobForm] = useState({
    companyName: '',
    roleTitle: '',
    packageLpa: 12,
    eligibilityCgpa: 7.0,
    driveDate: '',
    location: 'Bengaluru',
  });

  const load = () =>
    apiClient.get('/placements/overview').then((r) => setData(r.data.data || {})).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const handleCreateJob = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/placements/jobs', jobForm);
      toast.success('Drive Published', `${jobForm.companyName} — ${jobForm.roleTitle}`);
      setJobModal(false);
      load();
    } catch (err) {
      toast.error('Create Failed', getErrorMessage(err));
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      if (resumeFile) fd.append('resume', resumeFile);
      await apiClient.post(`/placements/jobs/${applyModal._id}/apply`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Application Submitted', `Applied for ${applyModal.companyName}`);
      setApplyModal(null);
      setResumeFile(null);
      load();
    } catch (err) {
      toast.error('Application Rejected', getErrorMessage(err));
    }
  };

  const updateAppStatus = async (id, status) => {
    try {
      await apiClient.patch(`/placements/applications/${id}`, { status });
      toast.success('Updated', `Candidate marked ${status}`);
      load();
    } catch (err) {
      toast.error('Update Failed', getErrorMessage(err));
    }
  };

  const downloadOffer = async (appId, refNo) => {
    try {
      const res = await apiClient.get(`/placements/applications/${appId}/offer-letter`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `Offer_${refNo}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Download Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Placement & Career Cell"
        description="Company recruitment drives, CGPA eligibility gating, resume uploads, interviews, and offer letters."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Placement' }]}
        actions={
          <PermissionGuard module={MODULES.PLACEMENT} action={ACTIONS.CREATE}>
            {!isStudent && (
              <Button onClick={() => setJobModal(true)}>
                <Plus className="h-4 w-4" /> Post Job Drive
              </Button>
            )}
          </PermissionGuard>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Active Job Postings" value={data.analytics?.activeJobs ?? 0} icon={Briefcase} accent="indigo" />
        <StatCard title="Applications" value={data.analytics?.totalApplications ?? 0} icon={Users} accent="purple" />
        <StatCard title="Offers Extended" value={data.analytics?.selectedCount ?? 0} icon={Award} accent="emerald" />
        <StatCard title="Highest Package" value={`${data.analytics?.highestPackageLpa ?? 0} LPA`} icon={Building2} accent="blue" />
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'jobs', label: 'Job Postings', icon: Briefcase, count: data.jobs?.length || 0 },
          { value: 'applications', label: 'Applications & Offers', icon: Award, count: data.applications?.length || 0 },
        ]}
      />

      {activeTab === 'jobs' && (
        <DataTable
          data={data.jobs || []}
          columns={[
            { key: 'companyName', label: 'Company', render: (r) => <span className="font-semibold">{r.companyName}</span> },
            { key: 'roleTitle', label: 'Role' },
            { key: 'packageLpa', label: 'CTC', render: (r) => <span className="font-bold text-emerald-400">{r.packageLpa} LPA</span> },
            { key: 'eligibilityCgpa', label: 'Min CGPA', render: (r) => `${r.eligibilityCgpa}+` },
            { key: 'driveDate', label: 'Drive Date', render: (r) => formatDate(r.driveDate) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              key: 'action',
              label: 'Action',
              render: (r) =>
                isStudent && (
                  <Button size="xs" onClick={() => setApplyModal(r)}>Apply Now</Button>
                ),
            },
          ]}
        />
      )}

      {activeTab === 'applications' && (
        <DataTable
          data={data.applications || []}
          columns={[
            { key: 'student', label: 'Candidate', render: (r) => `${r.studentId?.name || '-'} (${r.studentId?.admissionNumber || ''})` },
            { key: 'job', label: 'Company & Role', render: (r) => `${r.jobId?.companyName || ''} — ${r.jobId?.roleTitle || ''}` },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              key: 'actions',
              label: 'Actions',
              render: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  {!isStudent && r.status === 'applied' && (
                    <Button size="xs" variant="outline" onClick={() => updateAppStatus(r._id, 'interview_scheduled')}>Schedule Interview</Button>
                  )}
                  {!isStudent && ['applied', 'shortlisted', 'interview_scheduled'].includes(r.status) && (
                    <Button size="xs" variant="success" onClick={() => updateAppStatus(r._id, 'selected')}>Select & Issue Offer</Button>
                  )}
                  {r.status === 'selected' && (
                    <Button size="xs" onClick={() => downloadOffer(r._id, r.offerLetterNumber)}>
                      <Download className="h-3.5 w-3.5" /> Offer PDF
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}

      <FormDialog open={jobModal} onClose={() => setJobModal(false)} title="Publish Campus Job Posting">
        <form onSubmit={handleCreateJob} className="grid grid-cols-2 gap-3.5">
          <div><Label required>Company Name</Label><Input required value={jobForm.companyName} onChange={(e) => setJobForm({ ...jobForm, companyName: e.target.value })} /></div>
          <div><Label required>Role Title</Label><Input required value={jobForm.roleTitle} onChange={(e) => setJobForm({ ...jobForm, roleTitle: e.target.value })} /></div>
          <div><Label required>Package (LPA)</Label><Input type="number" step="0.5" required value={jobForm.packageLpa} onChange={(e) => setJobForm({ ...jobForm, packageLpa: e.target.value })} /></div>
          <div><Label required>Min CGPA</Label><Input type="number" step="0.1" required value={jobForm.eligibilityCgpa} onChange={(e) => setJobForm({ ...jobForm, eligibilityCgpa: e.target.value })} /></div>
          <div><Label required>Drive Date</Label><Input type="date" required value={jobForm.driveDate} onChange={(e) => setJobForm({ ...jobForm, driveDate: e.target.value })} /></div>
          <div><Label required>Location</Label><Input required value={jobForm.location} onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })} /></div>
          <div className="col-span-2 flex justify-end"><Button type="submit">Publish Drive</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={Boolean(applyModal)} onClose={() => setApplyModal(null)} title={`Apply: ${applyModal?.companyName || ''}`}>
        <form onSubmit={handleApply} className="space-y-4">
          <p className="text-xs text-[var(--theme-text-muted)]">
            Minimum CGPA required: <strong>{applyModal?.eligibilityCgpa}</strong>
          </p>
          <FileUploader file={resumeFile} onFileSelect={setResumeFile} label="Upload Resume (PDF/DOCX)" />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setApplyModal(null)}>Cancel</Button>
            <Button type="submit">Submit Application</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
