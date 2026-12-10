import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Calendar, Megaphone, MessageSquareWarning, PlaneTakeoff, Plus, Send, FileText } from 'lucide-react';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function NotificationsPage() {
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'notices');
  const [notifications, setNotifications] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [events, setEvents] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [scheduled, setScheduled] = useState([]);
  const [dispatchForm, setDispatchForm] = useState({
    title: '',
    body: '',
    channels: ['in_app', 'email'],
    targetRoles: '',
    scheduledFor: '',
  });
  const [templateForm, setTemplateForm] = useState({ name: '', channel: 'email', subject: '', body: '' });

  const [noticeModal, setNoticeModal] = useState(false);
  const [leaveModal, setLeaveModal] = useState(false);
  const [complaintModal, setComplaintModal] = useState(false);
  const [eventModal, setEventModal] = useState(false);

  const [noticeForm, setNoticeForm] = useState({ title: '', content: '', category: 'general' });
  const [leaveForm, setLeaveForm] = useState({ leaveType: 'casual', startDate: '', endDate: '', reason: '' });
  const [complaintForm, setComplaintForm] = useState({ title: '', description: '', category: 'academic', priority: 'medium' });
  const [eventForm, setEventForm] = useState({ title: '', subtitle: '', eventDate: '', startTime: '09:00 AM', endTime: '12:00 PM' });

  const loadAll = async () => {
    try {
      const [nRes, aRes, lRes, cRes, eRes, tRes, sRes] = await Promise.all([
        apiClient.get('/communication/notifications').catch(() => ({ data: { data: { notifications: [] } } })),
        apiClient.get('/communication/announcements').catch(() => ({ data: { data: [] } })),
        apiClient.get('/communication/leaves').catch(() => ({ data: { data: [] } })),
        apiClient.get('/communication/complaints').catch(() => ({ data: { data: [] } })),
        apiClient.get('/campus/events').catch(() => ({ data: { data: [] } })),
        apiClient.get('/communication/templates').catch(() => ({ data: { data: [] } })),
        apiClient.get('/communication/scheduled').catch(() => ({ data: { data: [] } })),
      ]);
      setNotifications(nRes.data.data?.notifications || []);
      setAnnouncements(aRes.data.data || []);
      setLeaves(lRes.data.data || []);
      setComplaints(cRes.data.data || []);
      setEvents(eRes.data.data || []);
      setTemplates(tRes.data.data || []);
      setScheduled(sRes.data.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const createAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/announcements', noticeForm);
      toast.success('Announcement Published', noticeForm.title);
      setNoticeModal(false);
      loadAll();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const createLeave = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/leaves', leaveForm);
      toast.success('Leave Requested', 'Submitted for approval');
      setLeaveModal(false);
      loadAll();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const reviewLeave = async (id, status) => {
    try {
      await apiClient.patch(`/communication/leaves/${id}/review`, { status });
      toast.success('Leave Updated', `Leave request ${status}`);
      loadAll();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const createComplaint = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/complaints', complaintForm);
      toast.success('Complaint Registered', 'Submitted to grievance cell');
      setComplaintModal(false);
      loadAll();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const resolveComplaint = async (id) => {
    try {
      await apiClient.patch(`/communication/complaints/${id}/resolve`, {
        status: 'resolved',
        resolutionNote: 'Resolved by campus administration',
      });
      toast.success('Resolved', 'Complaint marked resolved');
      loadAll();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const createEvent = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/campus/events', eventForm);
      toast.success('Event Added', eventForm.title);
      setEventModal(false);
      loadAll();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/communication/dispatch', {
        title: dispatchForm.title,
        body: dispatchForm.body,
        channels: dispatchForm.channels,
        targetRoles: dispatchForm.targetRoles ? [dispatchForm.targetRoles] : [],
        scheduledFor: dispatchForm.scheduledFor || null,
      });
      toast.success('Communication Center', res.data.message);
      setDispatchForm({ title: '', body: '', channels: ['in_app', 'email'], targetRoles: '', scheduledFor: '' });
      loadAll();
    } catch (err) {
      toast.error('Dispatch Failed', getErrorMessage(err));
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/communication/templates', templateForm);
      toast.success('Template Saved', templateForm.name);
      setTemplateForm({ name: '', channel: 'email', subject: '', body: '' });
      loadAll();
    } catch (err) {
      toast.error('Save Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communication, Leaves & Events"
        description="Official notice board, in-app notifications, leave workflows, grievance portal, and campus calendar."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Communication' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <PermissionGuard module={MODULES.COMMUNICATION} action={ACTIONS.CREATE}>
              <Button size="sm" onClick={() => setNoticeModal(true)}><Plus className="h-4 w-4" /> Post Notice</Button>
            </PermissionGuard>
            <PermissionGuard module={MODULES.LEAVES} action={ACTIONS.CREATE}>
              <Button size="sm" variant="outline" onClick={() => setLeaveModal(true)}>Apply Leave</Button>
            </PermissionGuard>
            <PermissionGuard module={MODULES.COMPLAINTS} action={ACTIONS.CREATE}>
              <Button size="sm" variant="outline" onClick={() => setComplaintModal(true)}>Log Complaint</Button>
            </PermissionGuard>
          </div>
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'notices', label: 'Notice Board', icon: Megaphone, count: announcements.length },
          { value: 'inbox', label: 'Notifications', icon: Bell, count: notifications.length },
          { value: 'dispatch', label: 'Multi-Channel & Templates', icon: Send, count: scheduled.length },
          { value: 'leaves', label: 'Leave Requests', icon: PlaneTakeoff, count: leaves.length },
          { value: 'complaints', label: 'Complaints', icon: MessageSquareWarning, count: complaints.length },
          { value: 'events', label: 'Event Calendar', icon: Calendar, count: events.length },
        ]}
      />

      {activeTab === 'notices' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {announcements.map((a) => (
            <Card key={a._id}>
              <CardHeader>
                <CardTitle>{a.title}</CardTitle>
                <StatusBadge status={a.category} />
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{a.content}</p>
                <p className="text-slate-400">Published {formatDate(a.createdAt)} by {a.publishedBy?.name}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {activeTab === 'inbox' && (
        <Card>
          <CardContent className="divide-y divide-white/10">
            {notifications.map((n) => (
              <div key={n._id} className="py-3 flex justify-between gap-4 text-xs">
                <div>
                  <p className="font-semibold text-sm">{n.title}</p>
                  <p className="text-slate-400">{n.message}</p>
                </div>
                <span className="text-slate-400 shrink-0">{formatDate(n.createdAt)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'dispatch' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-6">
            <CardHeader><CardTitle className="flex items-center gap-2"><Send className="h-4 w-4 text-[var(--theme-secondary)]" /> Multi-Channel Bulk & Scheduled Dispatch</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleDispatch} className="space-y-3">
                <div><Label required>Campaign Title</Label><Input required value={dispatchForm.title} onChange={(e) => setDispatchForm({ ...dispatchForm, title: e.target.value })} /></div>
                <div>
                  <Label>Channels</Label>
                  <div className="flex flex-wrap gap-3 text-xs">
                    {['in_app', 'email', 'push', 'whatsapp'].map((ch) => (
                      <label key={ch} className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={dispatchForm.channels.includes(ch)}
                          onChange={() =>
                            setDispatchForm((p) => ({
                              ...p,
                              channels: p.channels.includes(ch) ? p.channels.filter((x) => x !== ch) : [...p.channels, ch],
                            }))
                          }
                        />
                        <span className="uppercase">{ch.replace('_', '-')}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Target Role</Label>
                    <Select value={dispatchForm.targetRoles} onChange={(e) => setDispatchForm({ ...dispatchForm, targetRoles: e.target.value })}>
                      <option value="">All Campus Users</option>
                      <option value="student">Students</option>
                      <option value="parent">Parents</option>
                      <option value="staff">Staff</option>
                    </Select>
                  </div>
                  <div><Label>Schedule For (Optional)</Label><Input type="datetime-local" value={dispatchForm.scheduledFor} onChange={(e) => setDispatchForm({ ...dispatchForm, scheduledFor: e.target.value })} /></div>
                </div>
                <div><Label required>Message Body</Label><Textarea required value={dispatchForm.body} onChange={(e) => setDispatchForm({ ...dispatchForm, body: e.target.value })} /></div>
                <Button type="submit" className="w-full">Send / Schedule Broadcast</Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-4 w-4 text-[var(--theme-secondary)]" /> Templates & Delivery Logs</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleSaveTemplate} className="grid grid-cols-2 gap-2.5 border-b border-[var(--theme-border)] pb-4">
                <Input placeholder="Template Name" required value={templateForm.name} onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })} />
                <Input placeholder="Subject" required value={templateForm.subject} onChange={(e) => setTemplateForm({ ...templateForm, subject: e.target.value })} />
                <Input className="col-span-2" placeholder="Template Body..." required value={templateForm.body} onChange={(e) => setTemplateForm({ ...templateForm, body: e.target.value })} />
                <Button type="submit" size="xs" variant="outline" className="col-span-2">Save Template</Button>
              </form>
              <div className="space-y-2 text-xs max-h-56 overflow-y-auto">
                {scheduled.map((s) => (
                  <div key={s._id} className="rounded-xl border border-[var(--theme-border)] p-2.5 flex justify-between">
                    <div>
                      <p className="font-semibold">{s.title}</p>
                      <p className="text-[var(--theme-text-muted)]">{s.deliveryLog}</p>
                    </div>
                    <StatusBadge status={s.status === 'sent' ? 'active' : 'upcoming'} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'leaves' && (
        <Card>
          <CardContent className="divide-y divide-white/10">
            {leaves.map((l) => (
              <div key={l._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-sm">{l.applicantName} ({l.leaveType.toUpperCase()})</p>
                  <p className="text-slate-400">{formatDate(l.startDate)} – {formatDate(l.endDate)} · {l.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={l.status} />
                  {l.status === 'pending' && (
                    <PermissionGuard module={MODULES.LEAVES} action={ACTIONS.APPROVE}>
                      <Button size="xs" variant="success" onClick={() => reviewLeave(l._id, 'approved')}>Approve</Button>
                      <Button size="xs" variant="danger" onClick={() => reviewLeave(l._id, 'rejected')}>Reject</Button>
                    </PermissionGuard>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'complaints' && (
        <Card>
          <CardContent className="divide-y divide-white/10">
            {complaints.map((c) => (
              <div key={c._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-sm">{c.title}</p>
                  <p className="text-slate-400">{c.submittedByName} · {c.category} · {c.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={c.status} />
                  {c.status !== 'resolved' && (
                    <PermissionGuard module={MODULES.COMPLAINTS} action={ACTIONS.UPDATE}>
                      <Button size="xs" variant="success" onClick={() => resolveComplaint(c._id)}>Mark Resolved</Button>
                    </PermissionGuard>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {activeTab === 'events' && (
        <div className="space-y-4">
          <PermissionGuard module={MODULES.EVENTS} action={ACTIONS.CREATE}>
            <Button size="sm" onClick={() => setEventModal(true)}><Plus className="h-4 w-4" /> Add Campus Event</Button>
          </PermissionGuard>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {events.map((ev) => (
              <Card key={ev._id}>
                <CardHeader>
                  <CardTitle className="text-sm">{ev.title}</CardTitle>
                  <StatusBadge status={ev.category} />
                </CardHeader>
                <CardContent className="text-xs space-y-1">
                  <p className="text-slate-400">{ev.subtitle}</p>
                  <p className="font-semibold text-[#8B5CF6]">{formatDate(ev.eventDate)}</p>
                  <p className="text-slate-400">{ev.startTime} – {ev.endTime} · {ev.venue}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <FormDialog open={noticeModal} onClose={() => setNoticeModal(false)} title="Publish Announcement">
        <form onSubmit={createAnnouncement} className="space-y-3">
          <div><Label required>Title</Label><Input required value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} /></div>
          <div>
            <Label>Category</Label>
            <Select value={noticeForm.category} onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value })}>
              <option value="general">General</option><option value="academic">Academic</option><option value="examination">Examination</option><option value="urgent">Urgent</option>
            </Select>
          </div>
          <div><Label required>Content</Label><Textarea required value={noticeForm.content} onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Publish</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={leaveModal} onClose={() => setLeaveModal(false)} title="Submit Leave Request">
        <form onSubmit={createLeave} className="space-y-3">
          <div>
            <Label>Leave Type</Label>
            <Select value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })}>
              <option value="casual">Casual</option><option value="sick">Sick</option><option value="academic">Academic</option><option value="on_duty">On Duty</option>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label required>Start Date</Label><Input type="date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} /></div>
            <div><Label required>End Date</Label><Input type="date" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} /></div>
          </div>
          <div><Label required>Reason</Label><Textarea required value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Submit Request</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={complaintModal} onClose={() => setComplaintModal(false)} title="Register Grievance / Complaint">
        <form onSubmit={createComplaint} className="space-y-3">
          <div><Label required>Subject</Label><Input required value={complaintForm.title} onChange={(e) => setComplaintForm({ ...complaintForm, title: e.target.value })} /></div>
          <div>
            <Label>Category</Label>
            <Select value={complaintForm.category} onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })}>
              <option value="academic">Academic</option><option value="infrastructure">Infrastructure</option><option value="hostel">Hostel</option><option value="transport">Transport</option><option value="fees">Fees</option>
            </Select>
          </div>
          <div><Label required>Details</Label><Textarea required value={complaintForm.description} onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Submit Complaint</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={eventModal} onClose={() => setEventModal(false)} title="Add Campus Event">
        <form onSubmit={createEvent} className="space-y-3">
          <div><Label required>Event Title</Label><Input required value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} /></div>
          <div><Label>Subtitle</Label><Input value={eventForm.subtitle} onChange={(e) => setEventForm({ ...eventForm, subtitle: e.target.value })} /></div>
          <div><Label required>Date</Label><Input type="date" required value={eventForm.eventDate} onChange={(e) => setEventForm({ ...eventForm, eventDate: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Schedule Event</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}
