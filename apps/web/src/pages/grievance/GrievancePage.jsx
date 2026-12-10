import { useEffect, useState } from 'react';
import { AlertTriangle, MessageSquare, Plus, ShieldAlert } from 'lucide-react';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';
import { Switch } from '@/components/ui/Switch';
import { Badge } from '@/components/ui/Badge';

export function GrievancePage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);

  const [tickets, setTickets] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyStatus, setReplyStatus] = useState('in_progress');
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'academic',
    priority: 'medium',
    departmentId: '',
    isAnonymous: false,
  });

  const load = async () => {
    try {
      const [gRes, dRes] = await Promise.all([
        apiClient.get('/grievances'),
        apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      ]);
      setTickets(gRes.data.data || []);
      setDepartments(dRes.data.data || []);
    } catch (err) {
      toast.error('Load Failed', getErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/grievances', form);
      toast.success('Ticket Generated', res.data.message);
      setModalOpen(false);
      setForm({ title: '', description: '', category: 'academic', priority: 'medium', departmentId: '', isAnonymous: false });
      load();
    } catch (err) {
      toast.error('Submission Failed', getErrorMessage(err));
    }
  };

  const handleRespond = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.patch(`/grievances/${selectedTicket._id}/respond`, {
        message: replyText,
        status: replyStatus,
      });
      toast.success('Updated', 'Response added to ticket');
      setReplyText('');
      setSelectedTicket(res.data.data);
      load();
    } catch (err) {
      toast.error('Update Failed', getErrorMessage(err));
    }
  };

  const handleEscalate = async (ticketId) => {
    try {
      await apiClient.post(`/grievances/${ticketId}/escalate`, {
        reason: 'Escalated to higher administrative authority',
      });
      toast.warning('Ticket Escalated', 'Priority elevated to Critical');
      load();
    } catch (err) {
      toast.error('Escalation Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Grievance Redressal"
        description="Submit named or anonymous grievances with ticket tracking, department routing, escalations, and resolution feedback."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Grievance Portal' }]}
        actions={
          <PermissionGuard module={MODULES.GRIEVANCES} action={ACTIONS.CREATE}>
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" /> Submit Grievance
            </Button>
          </PermissionGuard>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tickets.map((t) => (
          <Card key={t._id}>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <span className="font-mono text-xs text-[var(--theme-primary)]">{t.ticketNumber}</span>
                  {t.title}
                </CardTitle>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                  By: {t.submittedByName} · {t.category} · {formatDate(t.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Badge variant={t.priority === 'critical' ? 'danger' : 'warning'}>{t.priority}</Badge>
                <StatusBadge status={t.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-[var(--theme-text)] leading-relaxed">{t.description}</p>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--theme-border)]">
                <span className="text-[var(--theme-text-muted)]">{t.responses?.length || 0} responses</span>
                <div className="flex gap-1.5">
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      setSelectedTicket(t);
                      setReplyStatus(t.status);
                    }}
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Thread / Respond
                  </Button>
                  {t.status !== 'resolved' && t.status !== 'escalated' && (
                    <Button size="xs" variant="danger" onClick={() => handleEscalate(t._id)}>
                      <AlertTriangle className="h-3.5 w-3.5" /> Escalate
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <FormDialog open={modalOpen} onClose={() => setModalOpen(false)} title="Submit Grievance Ticket">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div><Label required>Subject</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option value="academic">Academic</option>
                <option value="examination">Examination</option>
                <option value="hostel">Hostel</option>
                <option value="transport">Transport</option>
                <option value="fees">Fees</option>
                <option value="harassment">Harassment</option>
                <option value="infrastructure">Infrastructure</option>
              </Select>
            </div>
            <div>
              <Label>Priority</Label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Assign Department (Optional)</Label>
            <Select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
              <option value="">General Administration</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </div>
          <div><Label required>Description</Label><Textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="flex items-center justify-between rounded-xl border border-[var(--theme-border)] p-3">
            <div>
              <p className="text-xs font-semibold flex items-center gap-1.5"><ShieldAlert className="h-4 w-4 text-amber-400" /> Submit Anonymously</p>
              <p className="text-[11px] text-[var(--theme-text-muted)]">Your name and identity will be masked from department handlers.</p>
            </div>
            <Switch checked={form.isAnonymous} onCheckedChange={(val) => setForm({ ...form, isAnonymous: val })} />
          </div>
          <div className="flex justify-end"><Button type="submit">Generate Ticket</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={Boolean(selectedTicket)} onClose={() => setSelectedTicket(null)} title={`Ticket ${selectedTicket?.ticketNumber || ''}`} maxWidth="max-w-xl">
        {selectedTicket && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {(selectedTicket.responses || []).length === 0 ? (
                <p className="text-[var(--theme-text-muted)]">No responses yet.</p>
              ) : (
                selectedTicket.responses.map((r, i) => (
                  <div key={i} className="rounded-xl border border-[var(--theme-border)] p-3">
                    <div className="flex justify-between font-semibold">
                      <span>{r.authorName} ({r.authorRole})</span>
                      <span className="text-[var(--theme-text-muted)]">{formatDate(r.createdAt)}</span>
                    </div>
                    <p className="mt-1">{r.message}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleRespond} className="space-y-3 border-t border-[var(--theme-border)] pt-3">
              {!isStudent && (
                <div>
                  <Label>Update Status</Label>
                  <Select value={replyStatus} onChange={(e) => setReplyStatus(e.target.value)}>
                    <option value="open">Open</option><option value="in_progress">In Progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
                  </Select>
                </div>
              )}
              <div><Label required>Response</Label><Textarea required value={replyText} onChange={(e) => setReplyText(e.target.value)} /></div>
              <div className="flex justify-end"><Button type="submit" size="sm">Post Response</Button></div>
            </form>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
