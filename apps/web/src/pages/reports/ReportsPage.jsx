import { useCallback, useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { formatCurrency } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/EmptyAndErrorState';
import { ExportButton } from '@/components/common/ExportAndUpload';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Select } from '@/components/ui/FormControls';

export function ReportsPage() {
  const toast = useToast();
  const { activeTheme } = useTheme();
  const primaryColor = activeTheme?.colors?.primary || '#635BFF';
  const secondaryColor = activeTheme?.colors?.secondary || '#8B5CF6';
  const accentColor = activeTheme?.colors?.accent || '#38BDF8';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportType, setExportType] = useState('students');

  const loadReports = useCallback(async (signal) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get('/reports/overview', signal ? { signal } : undefined);
      setData(res.data.data);
    } catch (err) {
      if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
      const msg = getErrorMessage(err);
      setError(msg);
      toast.error('Reports Unavailable', msg);
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadReports(controller.signal);
    return () => controller.abort();
  }, [loadReports]);

  const handleExport = async (format) => {
    try {
      const res = await apiClient.get('/reports/export', {
        params: { type: exportType, format },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `edunexus_${exportType}.${format === 'excel' ? 'xlsx' : format}`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Export Ready', `Downloaded ${exportType} report (${format.toUpperCase()})`);
    } catch (err) {
      toast.error('Export Failed', getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error) {
    return (
      <Card>
        <CardContent>
          <ErrorState title="Reports Unavailable" description={error} onRetry={() => loadReports()} />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enterprise Reports & Analytics"
        description="Real-time institutional metrics across departments, attendance, academic pass rates, and fee collections."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Reports' }]}
        actions={
          <div className="flex items-center gap-2">
            <Select value={exportType} onChange={(e) => setExportType(e.target.value)} className="w-40">
              <option value="students">Student Report</option>
              <option value="attendance">Attendance Report</option>
              <option value="results">Academic Results</option>
              <option value="fees">Fee Collection</option>
            </Select>
            <ExportButton onExport={handleExport} />
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#8B5CF6]" /> Department Enrollment & Faculty
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.departmentReport || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="departmentCode" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderRadius: 12, border: `1px solid ${primaryColor}` }} />
                <Bar dataKey="students" name="Students" fill={primaryColor} radius={[6, 6, 0, 0]} />
                <Bar dataKey="staff" name="Staff" fill={accentColor} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Department Attendance %</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.attendanceReport || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="departmentCode" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderRadius: 12, border: `1px solid ${secondaryColor}` }} />
                <Bar dataKey="percentage" name="Attendance %" fill={secondaryColor} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Academic Performance (Avg SGPA & Pass Rate)</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(data?.academicReport || []).length === 0 ? (
              <p className="text-xs text-slate-400">No published academic performance records yet.</p>
            ) : (
              data.academicReport.map((r, i) => (
                <div key={i} className="flex items-center justify-between rounded-xl border border-white/10 p-3.5 text-xs">
                  <div>
                    <p className="font-semibold text-sm">{r.departmentName}</p>
                    <p className="text-slate-400">{r.totalEvaluated} evaluated students</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#8B5CF6]">Avg SGPA: {r.averageSgpa}</p>
                    <p className="text-emerald-400">Pass Rate: {r.passRate}%</p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Fee Collection Summary</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(data?.feeReport || []).length === 0 ? (
              <p className="text-xs text-slate-400">No fee collection transactions recorded.</p>
            ) : (
              data.feeReport.map((f) => (
                <div key={f.month} className="flex items-center justify-between rounded-xl border border-white/10 p-3.5 text-xs">
                  <span className="font-semibold">Month #{f.month} ({f.transactions} receipts)</span>
                  <span className="font-bold text-emerald-400">{formatCurrency(f.collected)}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
