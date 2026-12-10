import { useEffect, useState } from 'react';
import { Activity, Building, DatabaseBackup, Key, Plus, Server } from 'lucide-react';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { DataTable } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/FormControls';

export function SaasAdminPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [branchModal, setBranchModal] = useState(false);
  const [keyModal, setKeyModal] = useState(false);
  const [generatedKey, setGeneratedKey] = useState('');
  const [branchForm, setBranchForm] = useState({ name: '', code: '', city: '', address: '' });
  const [keyForm, setKeyForm] = useState({ name: '', webhookUrl: '' });

  const load = () =>
    apiClient.get('/saas/overview').then((r) => setData(r.data.data)).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/saas/campuses', branchForm);
      toast.success('Campus Branch Added', branchForm.name);
      setBranchModal(false);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const handleGenerateKey = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/saas/integrations', keyForm);
      setGeneratedKey(res.data.data.apiKey);
      toast.success('API Key Created', 'Copy your key now');
      setKeyModal(false);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const handleExportBackup = async () => {
    try {
      const res = await apiClient.get('/saas/backup/export');
      const blob = new Blob([JSON.stringify(res.data.data, null, 2)], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `edunexus_backup_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Backup Downloaded', 'Tenant snapshot JSON exported');
    } catch (err) {
      toast.error('Backup Failed', getErrorMessage(err));
    }
  };

  const health = data?.health || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multi-Tenant SaaS & System Monitoring"
        description="Manage multi-campus branches, API integrations, tenant data backups, and live infrastructure health."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'SaaS Admin' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleExportBackup}><DatabaseBackup className="h-4 w-4" /> Export Backup</Button>
            <Button variant="outline" onClick={() => setKeyModal(true)}><Key className="h-4 w-4" /> New API Key</Button>
            <Button onClick={() => setBranchModal(true)}><Plus className="h-4 w-4" /> Add Campus</Button>
          </div>
        }
      />

      {generatedKey && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs">
          <p className="font-bold text-emerald-400">New API Integration Key (shown once):</p>
          <p className="mt-1 font-mono break-all text-[var(--theme-text)]">{generatedKey}</p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="System Status" value={health.dbState || 'Online'} icon={Server} accent="emerald" />
        <StatCard title="Memory RSS" value={`${health.memoryRssMb ?? 0} MB`} icon={Activity} accent="indigo" />
        <StatCard title="Campuses" value={data?.campuses?.length ?? 0} icon={Building} accent="purple" />
        <StatCard title="API Integrations" value={data?.integrations?.length ?? 0} icon={Key} accent="blue" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Multi-Campus Branches</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              data={data?.campuses || []}
              columns={[
                { key: 'code', label: 'Code', render: (r) => <span className="font-mono font-bold">{r.code}</span> },
                { key: 'name', label: 'Campus' },
                { key: 'city', label: 'City' },
                { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              ]}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>API Integrations & Webhooks</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              data={data?.integrations || []}
              columns={[
                { key: 'name', label: 'Integration' },
                { key: 'keyPrefix', label: 'Key Prefix', render: (r) => <span className="font-mono text-xs">{r.keyPrefix}...</span> },
                { key: 'isActive', label: 'Status', render: (r) => <StatusBadge status={r.isActive ? 'active' : 'inactive'} /> },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <FormDialog open={branchModal} onClose={() => setBranchModal(false)} title="Register Campus Branch">
        <form onSubmit={handleCreateBranch} className="space-y-3">
          <div><Label required>Campus Name</Label><Input required value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} /></div>
          <div><Label required>Code</Label><Input required value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} /></div>
          <div><Label required>City</Label><Input required value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} /></div>
          <div><Label>Address</Label><Input value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Add Campus</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={keyModal} onClose={() => setKeyModal(false)} title="Create External API Key">
        <form onSubmit={handleGenerateKey} className="space-y-3">
          <div><Label required>Integration Name</Label><Input required value={keyForm.name} onChange={(e) => setKeyForm({ ...keyForm, name: e.target.value })} placeholder="Biometric Sync Service" /></div>
          <div><Label>Webhook URL</Label><Input value={keyForm.webhookUrl} onChange={(e) => setKeyForm({ ...keyForm, webhookUrl: e.target.value })} placeholder="https://..." /></div>
          <div className="flex justify-end"><Button type="submit">Generate Key</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}
