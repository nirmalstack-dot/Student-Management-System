import { useEffect, useState } from 'react';
import { Award, Calendar, CreditCard, Link2, MessageSquare, Users } from 'lucide-react';
import { ROLES } from '@edunexus/constants';
import { formatCurrency, formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function ParentPortalPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isParent = hasRole(ROLES.PARENT);

  const [children, setChildren] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [childOverview, setChildOverview] = useState(null);
  const [links, setLinks] = useState([]);
  const [students, setStudents] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');

  const [linkModal, setLinkModal] = useState(false);
  const [meetingModal, setMeetingModal] = useState(false);
  const [linkForm, setLinkForm] = useState({ parentName: '', parentEmail: '', parentPhone: '', studentId: '', relationship: 'Father' });
  const [meetingForm, setMeetingForm] = useState({ studentId: '', staffId: '', scheduledAt: '', topic: '', mode: 'in_person' });
  const [messageText, setMessageText] = useState('');
  const [messageStaffId, setMessageStaffId] = useState('');

  const loadInitial = async () => {
    try {
      const [cRes, mRes, msgRes, stRes] = await Promise.all([
        apiClient.get('/parent/children'),
        apiClient.get('/parent/meetings'),
        apiClient.get('/parent/messages'),
        apiClient.get('/staff', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      ]);
      const childList = cRes.data.data?.children || [];
      setChildren(childList);
      setLinks(cRes.data.data?.links || []);
      setMeetings(mRes.data.data || []);
      setMessages(msgRes.data.data || []);
      setStaffList(stRes.data.data || []);
      if (stRes.data.data?.[0]) setMessageStaffId(stRes.data.data[0]._id);

      if (childList[0] && !selectedStudentId) {
        const sid = childList[0].student._id;
        setSelectedStudentId(sid);
        setMeetingForm((p) => ({ ...p, studentId: sid }));
      }
      if (!isParent) {
        const allSt = await apiClient.get('/students', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } }));
        setStudents(allSt.data.data || []);
      }
    } catch (err) {
      toast.error('Load Failed', getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    if (!selectedStudentId) return;
    apiClient
      .get(`/parent/children/${selectedStudentId}/overview`)
      .then((res) => setChildOverview(res.data.data))
      .catch((err) => toast.error('Child Overview Restricted', getErrorMessage(err)));
  }, [selectedStudentId]);

  const handleCreateLink = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/parent/links', { ...linkForm, verificationStatus: 'verified' });
      toast.success('Parent Linked', 'Verified parent-student relationship created');
      setLinkModal(false);
      loadInitial();
    } catch (err) {
      toast.error('Link Failed', getErrorMessage(err));
    }
  };

  const handleBookMeeting = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/parent/meetings', meetingForm);
      toast.success('Meeting Requested', 'Faculty member has been notified');
      setMeetingModal(false);
      loadInitial();
    } catch (err) {
      toast.error('Booking Failed', getErrorMessage(err));
    }
  };

  const handleUpdateMeeting = async (id, status) => {
    try {
      await apiClient.patch(`/parent/meetings/${id}`, { status });
      toast.success('Meeting Updated', `Status set to ${status}`);
      loadInitial();
    } catch (err) {
      toast.error('Update Failed', getErrorMessage(err));
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    try {
      await apiClient.post('/parent/messages', {
        studentId: selectedStudentId || students[0]?._id,
        staffId: messageStaffId,
        message: messageText,
      });
      setMessageText('');
      toast.success('Message Sent', 'Delivered to faculty inbox');
      loadInitial();
    } catch (err) {
      toast.error('Send Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parent Portal & Family Connect"
        description={
          isParent
            ? 'Monitor verified linked children attendance, results, fees, assignments, and communicate with faculty.'
            : 'Manage verified parent-student links, parent-teacher meetings, and family communications.'
        }
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Parent Portal' }]}
        actions={
          <div className="flex gap-2">
            {isParent && children.length > 0 && (
              <Button onClick={() => setMeetingModal(true)}>
                <Calendar className="h-4 w-4" /> Book Teacher Meeting
              </Button>
            )}
            {!isParent && hasRole(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SUB_ADMIN) && (
              <Button onClick={() => setLinkModal(true)}>
                <Link2 className="h-4 w-4" /> Link & Verify Parent
              </Button>
            )}
          </div>
        }
      />

      {isParent && children.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <Label className="mb-0">Select Child:</Label>
          {children.map((ch) => (
            <button
              key={ch.student._id}
              type="button"
              onClick={() => setSelectedStudentId(ch.student._id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold border transition-all cursor-pointer ${
                selectedStudentId === ch.student._id
                  ? 'gradient-pill text-white border-transparent'
                  : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
              }`}
            >
              {ch.student.name} ({ch.student.admissionNumber}) · {ch.relationship}
            </button>
          ))}
        </div>
      )}

      {isParent && childOverview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard title="Child Attendance" value={`${childOverview.stats.attendancePercentage}%`} icon={Users} accent="indigo" />
          <StatCard title="Latest CGPA" value={childOverview.stats.latestCgpa || 'N/A'} icon={Award} accent="purple" />
          <StatCard title="Pending Fee Due" value={formatCurrency(childOverview.stats.pendingFeeDue)} icon={CreditCard} accent="amber" />
          <StatCard title="Active Assignments" value={childOverview.stats.assignmentsCount} icon={Calendar} accent="blue" />
        </div>
      )}

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          ...(isParent ? [{ value: 'overview', label: 'Child Academic Feed', icon: Award }] : []),
          ...(!isParent ? [{ value: 'links', label: 'Verified Parent Links', icon: Link2, count: links.length }] : []),
          { value: 'meetings', label: 'Parent-Teacher Meetings', icon: Calendar, count: meetings.length },
          { value: 'messages', label: 'Teacher Messages', icon: MessageSquare, count: messages.length },
        ]}
      />

      {activeTab === 'overview' && isParent && childOverview && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader><CardTitle>Published Results & Marks</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {childOverview.results?.length === 0 ? (
                <p className="text-[var(--theme-text-muted)]">No published results yet.</p>
              ) : (
                childOverview.results.map((r) => (
                  <div key={r._id} className="flex justify-between rounded-xl border border-[var(--theme-border)] p-3">
                    <div>
                      <p className="font-semibold">{r.examinationId?.name || 'Semester Result'}</p>
                      <p className="text-[var(--theme-text-muted)]">SGPA: {r.sgpa} · CGPA: {r.cgpa}</p>
                    </div>
                    <StatusBadge status={r.resultStatus} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Recent Attendance & Fees</CardTitle></CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {childOverview.attendance?.slice(0, 5).map((a) => (
                <div key={a._id} className="flex justify-between rounded-xl border border-[var(--theme-border)] p-2.5">
                  <span>{formatDate(a.date)} · {a.subjectId?.code}</span>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'links' && !isParent && (
        <Card>
          <CardContent className="divide-y divide-[var(--theme-border)]">
            {links.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--theme-text-muted)]">No parent accounts linked yet.</p>
            ) : (
              links.map((l) => (
                <div key={l._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-sm">{l.name} ({l.email})</p>
                    <p className="text-[var(--theme-text-muted)]">
                      Children: {(l.linkedStudents || []).map((s) => `${s.studentId?.name} [${s.verificationStatus}]`).join(', ')}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'meetings' && (
        <Card>
          <CardContent className="divide-y divide-[var(--theme-border)]">
            {meetings.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--theme-text-muted)]">No meetings scheduled.</p>
            ) : (
              meetings.map((m) => (
                <div key={m._id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-sm">{m.topic}</p>
                    <p className="text-[var(--theme-text-muted)]">
                      Student: {m.studentId?.name} · Teacher: {m.staffId?.name} · {formatDate(m.scheduledAt)} ({m.mode})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={m.status} />
                    {!isParent && m.status === 'requested' && (
                      <Button size="xs" variant="success" onClick={() => handleUpdateMeeting(m._id, 'confirmed')}>Confirm</Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'messages' && (
        <Card>
          <CardHeader><CardTitle>Parent – Faculty Communication Thread</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {isParent && (
              <form onSubmit={handleSendMessage} className="flex flex-col sm:flex-row gap-2">
                <Select value={messageStaffId} onChange={(e) => setMessageStaffId(e.target.value)} className="sm:w-56">
                  {staffList.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                </Select>
                <Input value={messageText} onChange={(e) => setMessageText(e.target.value)} placeholder="Write a message to faculty..." />
                <Button type="submit" size="sm">Send</Button>
              </form>
            )}
            <div className="divide-y divide-[var(--theme-border)]">
              {messages.map((msg) => (
                <div key={msg._id} className="py-3 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold">{msg.senderName} ({msg.senderRole})</span>
                    <span className="text-[var(--theme-text-muted)]">{formatDate(msg.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-[var(--theme-text)]">{msg.message}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modals */}
      <FormDialog open={linkModal} onClose={() => setLinkModal(false)} title="Link & Verify Parent Account">
        <form onSubmit={handleCreateLink} className="space-y-3">
          <div><Label required>Parent Name</Label><Input required value={linkForm.parentName} onChange={(e) => setLinkForm({ ...linkForm, parentName: e.target.value })} /></div>
          <div><Label required>Parent Email</Label><Input type="email" required value={linkForm.parentEmail} onChange={(e) => setLinkForm({ ...linkForm, parentEmail: e.target.value })} /></div>
          <div>
            <Label required>Student</Label>
            <Select required value={linkForm.studentId} onChange={(e) => setLinkForm({ ...linkForm, studentId: e.target.value })}>
              <option value="">Select Student</option>
              {students.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.admissionNumber})</option>)}
            </Select>
          </div>
          <div>
            <Label>Relationship</Label>
            <Select value={linkForm.relationship} onChange={(e) => setLinkForm({ ...linkForm, relationship: e.target.value })}>
              <option value="Father">Father</option><option value="Mother">Mother</option><option value="Guardian">Guardian</option>
            </Select>
          </div>
          <div className="flex justify-end"><Button type="submit">Link & Verify</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={meetingModal} onClose={() => setMeetingModal(false)} title="Book Parent-Teacher Meeting">
        <form onSubmit={handleBookMeeting} className="space-y-3">
          <div>
            <Label required>Faculty Member</Label>
            <Select required value={meetingForm.staffId} onChange={(e) => setMeetingForm({ ...meetingForm, staffId: e.target.value })}>
              <option value="">Select Teacher</option>
              {staffList.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.designation})</option>)}
            </Select>
          </div>
          <div><Label required>Preferred Date & Time</Label><Input type="datetime-local" required value={meetingForm.scheduledAt} onChange={(e) => setMeetingForm({ ...meetingForm, scheduledAt: e.target.value })} /></div>
          <div><Label required>Meeting Topic</Label><Input required value={meetingForm.topic} onChange={(e) => setMeetingForm({ ...meetingForm, topic: e.target.value })} /></div>
          <div>
            <Label>Mode</Label>
            <Select value={meetingForm.mode} onChange={(e) => setMeetingForm({ ...meetingForm, mode: e.target.value })}>
              <option value="in_person">In-Person Campus Meeting</option>
              <option value="video">Video Call</option>
            </Select>
          </div>
          <div className="flex justify-end"><Button type="submit">Request Meeting</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}
