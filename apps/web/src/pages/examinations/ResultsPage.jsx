import { useEffect, useState } from 'react';
import { Award, Printer } from 'lucide-react';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { EmptyState, ErrorState } from '@/components/common/EmptyAndErrorState';
import { FormDialog } from '@/components/common/Dialogs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

export function ResultsPage() {
  const toast = useToast();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTranscript, setSelectedTranscript] = useState(null);

  const loadResults = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/results');
      setResults(res.data.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResults();
  }, []);

  const handleExportPdf = async () => {
    try {
      const res = await apiClient.get('/reports/export', {
        params: { type: 'results', format: 'pdf' },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'edunexus_results.pdf';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Export Unavailable', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Published Examination Results"
        description="Official semester grade sheets, SGPA/CGPA calculations, and downloadable transcripts."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Results' }]}
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState description={error} onRetry={loadResults} />
      ) : results.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No published results yet"
          description="Published examination grade cards will appear here once approved by the Controller of Examinations / Admin."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {results.map((r) => (
            <Card key={r._id} elevated>
              <CardHeader>
                <div>
                  <CardTitle>{r.examinationId?.name || 'Semester Result'}</CardTitle>
                  <p className="text-xs text-slate-400">
                    {r.studentId?.name} ({r.studentId?.admissionNumber}) · Sem {r.semesterNumber}
                  </p>
                </div>
                <StatusBadge status={r.resultStatus} />
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl border border-white/10 p-3">
                    <p className="text-[11px] text-slate-400">SGPA</p>
                    <p className="text-xl font-bold text-sky-400">{r.sgpa.toFixed(2)}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 p-3">
                    <p className="text-[11px] text-slate-400">CGPA</p>
                    <p className="text-xl font-bold text-[#8B5CF6]">{r.cgpa.toFixed(2)}</p>
                  </div>
                  <div className="rounded-xl border border-white/10 p-3">
                    <p className="text-[11px] text-slate-400">Credits</p>
                    <p className="text-xl font-bold text-emerald-400">{r.totalCredits}</p>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="outline" onClick={() => setSelectedTranscript(r)}>
                    View Marksheet
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <FormDialog
        open={Boolean(selectedTranscript)}
        onClose={() => setSelectedTranscript(null)}
        title="Official Statement of Marks"
        maxWidth="max-w-2xl"
      >
        {selectedTranscript && (
          <div className="space-y-4 text-xs">
            <div className="flex justify-between rounded-xl border border-white/10 p-4">
              <div>
                <p className="font-bold text-sm">{selectedTranscript.studentId?.name}</p>
                <p className="text-slate-400 font-mono">{selectedTranscript.studentId?.admissionNumber}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold">{selectedTranscript.examinationId?.name}</p>
                <p className="text-slate-400">SGPA: {selectedTranscript.sgpa} | CGPA: {selectedTranscript.cgpa}</p>
              </div>
            </div>

            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-slate-400 uppercase">
                  <th className="py-2">Code</th>
                  <th className="py-2">Subject</th>
                  <th className="py-2">Credits</th>
                  <th className="py-2">Total</th>
                  <th className="py-2">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {selectedTranscript.subjects?.map((s, idx) => (
                  <tr key={idx}>
                    <td className="py-2 font-mono">{s.subjectCode}</td>
                    <td className="py-2">{s.subjectName}</td>
                    <td className="py-2">{s.credits}</td>
                    <td className="py-2">{s.totalMarks}/{s.maxMarks}</td>
                    <td className="py-2 font-bold text-[#8B5CF6]">{s.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end gap-2 pt-2">
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print Marksheet
              </Button>
              <Button size="sm" onClick={handleExportPdf}>
                Download PDF
              </Button>
            </div>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
