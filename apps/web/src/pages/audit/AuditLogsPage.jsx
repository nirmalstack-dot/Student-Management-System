import { useCallback, useEffect, useState } from 'react';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { CommonFilterBar } from '@/components/common/Filters';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/Badge';

export function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const query = useListQuery({
    initialFilters: { action: '', status: '' },
    initialSortBy: 'createdAt',
    initialSortOrder: 'desc',
    initialLimit: 20,
  });

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/rbac/audit-logs', {
        params: query.queryParams,
      });
      setLogs(res.data.data || []);
      setMeta(res.data.meta || null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [query.queryParams]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const columns = [
    {
      key: 'actorName',
      label: 'Actor',
      sortable: true,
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
      sortable: true,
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
      sortable: true,
      render: (row) => (
        <StatusBadge status={row.status === 'success' ? 'active' : 'rejected'} />
      ),
    },
    {
      key: 'createdAt',
      label: 'Timestamp',
      sortable: true,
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

      <CommonFilterBar
        query={query}
        searchPlaceholder="Search audit logs by actor, module, or description..."
        dateLabel="Log Date"
        totalCount={meta?.total}
        itemLabel="logs"
        sortOptions={[
          { value: 'createdAt', label: 'Timestamp' },
          { value: 'actorName', label: 'Actor Name' },
          { value: 'module', label: 'Module' },
          { value: 'action', label: 'Action' },
          { value: 'status', label: 'Outcome' },
        ]}
        filters={[
          {
            key: 'action',
            label: 'Action',
            options: [
              { value: 'create', label: 'Create' },
              { value: 'update', label: 'Update' },
              { value: 'delete', label: 'Delete' },
              { value: 'assign', label: 'Assign' },
              { value: 'approve', label: 'Approve' },
              { value: 'login', label: 'Login' },
            ],
          },
          {
            key: 'status',
            label: 'Outcome',
            options: [
              { value: 'success', label: 'Success' },
              { value: 'denied', label: 'Denied' },
            ],
          },
        ]}
      />

      <DataTable
        columns={columns}
        data={logs}
        loading={loading}
        error={error}
        onRetry={loadLogs}
        meta={meta}
        onPageChange={query.setPage}
        sortBy={query.sortBy}
        sortOrder={query.sortOrder}
        onSort={query.onTableSort}
        emptyTitle="No audit logs matched"
        emptyDescription="Try clearing or adjusting your date range, action, or search query."
        emptyActionLabel={query.hasActiveFilters ? 'Reset Filters' : undefined}
        onEmptyAction={query.hasActiveFilters ? query.resetAll : undefined}
      />
    </div>
  );
}
