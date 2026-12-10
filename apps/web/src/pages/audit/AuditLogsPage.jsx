import { useEffect, useState } from 'react';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { SearchFilter } from '@/components/common/Filters';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@edunexus/shared';

export function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const loadLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/rbac/audit-logs', {
        params: { page, limit: 15, search },
      });
      setLogs(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [page, search]);

  const columns = [
    {
      key: 'actorName',
      label: 'Actor',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{row.actorName}</p>
          <p className="text-[11px] text-slate-400 uppercase">{row.actorRole}</p>
        </div>
      ),
    },
    {
      key: 'module',
      label: 'Module & Action',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge variant="purple">{row.module}</Badge>
          <Badge variant="default">{row.action}</Badge>
        </div>
      ),
    },
    { key: 'description', label: 'Description' },
    {
      key: 'status',
      label: 'Outcome',
      render: (row) => (
        <StatusBadge status={row.status === 'success' ? 'active' : 'rejected'} />
      ),
    },
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-400">{formatDate(row.createdAt)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Audit Logs"
        description="Immutable ledger of institutional actions, approvals, mutations, and denied access attempts."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Audit Logs' }]}
      />

      <SearchFilter
        value={search}
        onChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        placeholder="Search audit logs by actor or description..."
      />

      <DataTable
        columns={columns}
        data={logs}
        loading={loading}
        error={error}
        onRetry={loadLogs}
        meta={meta}
        onPageChange={setPage}
      />
    </div>
  );
}
