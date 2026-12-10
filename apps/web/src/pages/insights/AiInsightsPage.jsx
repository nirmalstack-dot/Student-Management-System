import { useEffect, useState } from 'react';
import { AlertTriangle, BrainCircuit, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useTheme } from '@/context/ThemeContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Label, Select, Textarea } from '@/components/ui/FormControls';

export function AiInsightsPage() {
  const toast = useToast();
  const { activeTheme } = useTheme();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(null);
  const [reviewStatus, setReviewStatus] = useState('intervention_planned');
  const [teacherNotes, setTeacherNotes] = useState('');
  const [actionPlan, setActionPlan] = useState('');

  const loadInsights = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/ai-insights');
      setData(res.data.data);
    } catch (err) {
      toast.error('Failed to load insights', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, []);

  const handleSaveReview = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/ai-insights/${reviewing.studentId}/review`, {
        reviewStatus,
        teacherNotes,
        actionPlan,
        riskLevel: reviewing.riskLevel,
        riskScore: reviewing.riskScore,
      });
      toast.success('Teacher Review Saved', `Intervention plan recorded for ${reviewing.studentName}`);
      setReviewing(null);
      loadInsights();
    } catch (err) {
      toast.error('Save Failed', getErrorMessage(err));
    }
  };

  if (loading) return <div className="p-8 text-sm text-[var(--theme-text-muted)]">Analyzing academic telemetry...</div>;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Academic Insights & Early Warning"
        description="Explainable attendance & assessment risk indicators with mandatory faculty review before intervention."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'AI Academic Insights' }]}
      />

      <div className="flex items-start gap-3 rounded-2xl border border-[var(--theme-primary)]/30 bg-[var(--theme-primary-soft)] p-4 text-xs">
        <Info className="h-4 w-4 text-[var(--theme-primary)] shrink-0 mt-0.5" />
        <p className="text-[var(--theme-text)]">
          <strong>Human-in-the-Loop Policy:</strong> {data?.advisoryDisclaimer}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Students Analyzed" value={data?.summary?.totalAnalyzed ?? 0} icon={BrainCircuit} accent="indigo" />
        <StatCard title="High Risk Alerts" value={data?.summary?.highRisk ?? 0} icon={ShieldAlert} accent="amber" />
        <StatCard title="Medium Risk" value={data?.summary?.mediumRisk ?? 0} icon={AlertTriangle} accent="purple" />
        <StatCard title="On Track (Low Risk)" value={data?.summary?.lowRisk ?? 0} icon={CheckCircle2} accent="emerald" />
      </div>

      <Card>
        <CardHeader><CardTitle>Department Comparison: Avg Attendance % vs Assessment %</CardTitle></CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.departmentComparison || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis dataKey="departmentCode" stroke="#94A3B8" fontSize={11} />
              <YAxis stroke="#94A3B8" fontSize={11} domain={[0, 100]} />
              <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderRadius: 12 }} />
              <Bar dataKey="avgAttendancePct" name="Avg Attendance %" fill={activeTheme.colors.accent} radius={[6, 6, 0, 0]} />
              <Bar dataKey="avgMarksPct" name="Avg Marks %" fill={activeTheme.colors.primary} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {(data?.studentInsights || []).map((st) => (
          <Card key={st.studentId}>
            <CardHeader>
              <div>
                <CardTitle>{st.studentName}</CardTitle>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  {st.admissionNumber} · {st.departmentCode} · Attendance {st.attendancePct}% · Marks {st.avgMarksPct}%
                </p>
              </div>
              <StatusBadge status={st.riskLevel === 'high' ? 'overdue' : st.riskLevel === 'medium' ? 'pending' : 'active'} />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <p className="font-semibold text-[var(--theme-text)] mb-1">Explainable Risk Factors (Score {st.riskScore}/100)</p>
                <ul className="list-disc pl-4 space-y-1 text-[var(--theme-text-muted)]">
                  {st.explainableFactors.map((f, i) => <li key={i}>{f}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[var(--theme-text)] mb-1">Recommended Suggestions</p>
                <ul className="list-disc pl-4 space-y-1 text-emerald-400">
                  {st.improvementSuggestions.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--theme-border)]">
                <span className="text-[11px] text-[var(--theme-text-muted)]">
                  Review: <strong className="uppercase">{st.teacherReview?.reviewStatus?.replace('_', ' ')}</strong>
                </span>
                <PermissionGuard module={MODULES.AI_INSIGHTS} action={ACTIONS.APPROVE}>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setReviewing(st);
                      setReviewStatus(st.teacherReview?.reviewStatus || 'intervention_planned');
                      setTeacherNotes(st.teacherReview?.teacherNotes || '');
                      setActionPlan(st.teacherReview?.actionPlan || st.improvementSuggestions[0] || '');
                    }}
                  >
                    Faculty Review
                  </Button>
                </PermissionGuard>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <FormDialog open={Boolean(reviewing)} onClose={() => setReviewing(null)} title={`Faculty Intervention Review — ${reviewing?.studentName || ''}`}>
        <form onSubmit={handleSaveReview} className="space-y-3.5">
          <div>
            <Label>Decision Status</Label>
            <Select value={reviewStatus} onChange={(e) => setReviewStatus(e.target.value)}>
              <option value="intervention_planned">Intervention Planned</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismiss Advisory</option>
            </Select>
          </div>
          <div><Label>Action Plan</Label><Textarea value={actionPlan} onChange={(e) => setActionPlan(e.target.value)} /></div>
          <div><Label>Teacher Notes</Label><Textarea value={teacherNotes} onChange={(e) => setTeacherNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReviewing(null)}>Cancel</Button>
            <Button type="submit">Save Teacher Review</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
