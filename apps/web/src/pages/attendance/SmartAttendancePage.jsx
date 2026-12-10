import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, QrCode, ScanLine, ShieldCheck, XCircle } from 'lucide-react';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function SmartAttendancePage() {
  const toast = useToast();
  const { hasRole, can } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);
  const canApprove = can(MODULES.SMART_ATTENDANCE, ACTIONS.APPROVE);

  const [activeTab, setActiveTab] = useState(isStudent ? 'checkin' : 'qr');
  const [sessions, setSessions] = useState([]);
  const [biometricLogs, setBiometricLogs] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [qrForm, setQrForm] = useState({
    departmentId: '',
    courseId: '',
    sectionId: '',
    subjectId: '',
    periodNumber: 1,
    validMinutes: 15,
    lateAfterMinutes: 5,
  });
  const [qrTokenInput, setQrTokenInput] = useState('');
  const [bioPunchesText, setBioPunchesText] = useState('ADM20260001\nADM20260002');
  const [bioSubjectId, setBioSubjectId] = useState('');
  const [corrForm, setCorrForm] = useState({ subjectId: '', dateKey: new Date().toISOString().slice(0, 10), requestedStatus: 'on_duty', reason: '' });

  const loadAll = async () => {
    try {
      const [sRes, bRes, cRes, dRes, crRes, secRes, subRes] = await Promise.all([
        apiClient.get('/smart-attendance/qr-sessions').catch(() => ({ data: { data: [] } })),
        apiClient.get('/smart-attendance/biometric-logs').catch(() => ({ data: { data: [] } })),
        apiClient.get('/smart-attendance/corrections').catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/sections').catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
      ]);
      setSessions(sRes.data.data || []);
      setBiometricLogs(bRes.data.data || []);
      setCorrections(cRes.data.data || []);
      const depts = dRes.data.data || [];
      const crs = crRes.data.data || [];
      const secs = secRes.data.data || [];
      const subs = subRes.data.data || [];
      setDepartments(depts);
      setCourses(crs);
      setSections(secs);
      setSubjects(subs);
      setQrForm((p) => ({
        ...p,
        departmentId: p.departmentId || depts[0]?._id || '',
        courseId: p.courseId || crs[0]?._id || '',
        sectionId: p.sectionId || secs[0]?._id || '',
        subjectId: p.subjectId || subs[0]?._id || '',
      }));
      if (subs[0]) {
        setBioSubjectId((p) => p || subs[0]._id);
        setCorrForm((p) => ({ ...p, subjectId: p.subjectId || subs[0]._id }));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleStartQr = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/smart-attendance/qr-sessions', qrForm);
      toast.success('QR Session Active', `Token: ${res.data.data.token}`);
      loadAll();
    } catch (err) {
      toast.error('QR Start Failed', getErrorMessage(err));
    }
  };

  const handleCheckIn = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/smart-attendance/qr-checkin', { token: qrTokenInput });
      toast.success('Attendance Recorded', res.data.message);
      setQrTokenInput('');
      loadAll();
    } catch (err) {
      toast.error('Check-in Failed', getErrorMessage(err));
    }
  };

  const handleBiometricImport = async (e) => {
    e.preventDefault();
    const lines = bioPunchesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    try {
      const res = await apiClient.post('/smart-attendance/biometric-import', {
        deviceId: 'BIO-GATE-01',
        subjectId: bioSubjectId,
        punches: lines.map((adm) => ({ admissionNumber: adm, punchTime: new Date().toISOString() })),
      });
      toast.success('Biometric Sync Complete', res.data.message);
      loadAll();
    } catch (err) {
      toast.error('Import Failed', getErrorMessage(err));
    }
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/smart-attendance/corrections', corrForm);
      toast.success('Correction Requested', 'Sent to HOD/Admin for approval');
      setCorrForm((p) => ({ ...p, reason: '' }));
      loadAll();
    } catch (err) {
      toast.error('Request Failed', getErrorMessage(err));
    }
  };

  const handleReviewCorrection = async (id, status) => {
    try {
      await apiClient.patch(`/smart-attendance/corrections/${id}`, { status });
      toast.success('Correction Updated', `Marked ${status}`);
      loadAll();
    } catch (err) {
      toast.error('Review Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Attendance Suite"
        description="Dynamic QR attendance sessions, biometric device punch imports, late-entry tracking, and correction approvals."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Smart Attendance' }]}
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          ...(!isStudent ? [{ value: 'qr', label: 'QR Session Generator', icon: QrCode, count: sessions.length }] : []),
          ...(isStudent ? [{ value: 'checkin', label: 'QR Check-In', icon: ScanLine }] : []),
          ...(!isStudent ? [{ value: 'biometric', label: 'Biometric Device Sync', icon: Cpu, count: biometricLogs.length }] : []),
          { value: 'corrections', label: 'Correction Approvals', icon: ShieldCheck, count: corrections.length },
        ]}
      />

      {activeTab === 'qr' && !isStudent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader><CardTitle>Generate Timed QR Session</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleStartQr} className="space-y-3.5">
                <div>
                  <Label>Department</Label>
                  <Select value={qrForm.departmentId} onChange={(e) => setQrForm({ ...qrForm, departmentId: e.target.value })}>
                    {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </Select>
                </div>
                <div>
                  <Label>Course</Label>
                  <Select value={qrForm.courseId} onChange={(e) => setQrForm({ ...qrForm, courseId: e.target.value })}>
                    {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Section</Label>
                    <Select value={qrForm.sectionId} onChange={(e) => setQrForm({ ...qrForm, sectionId: e.target.value })}>
                      {sections.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                    </Select>
                  </div>
                  <div>
                    <Label>Subject</Label>
                    <Select value={qrForm.subjectId} onChange={(e) => setQrForm({ ...qrForm, subjectId: e.target.value })}>
                      {subjects.map((sub) => <option key={sub._id} value={sub._id}>{sub.code}</option>)}
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div><Label>Period</Label><Input type="number" value={qrForm.periodNumber} onChange={(e) => setQrForm({ ...qrForm, periodNumber: e.target.value })} /></div>
                  <div><Label>Valid (min)</Label><Input type="number" value={qrForm.validMinutes} onChange={(e) => setQrForm({ ...qrForm, validMinutes: e.target.value })} /></div>
                  <div><Label>Late After</Label><Input type="number" value={qrForm.lateAfterMinutes} onChange={(e) => setQrForm({ ...qrForm, lateAfterMinutes: e.target.value })} /></div>
                </div>
                <Button type="submit" className="w-full"><QrCode className="h-4 w-4" /> Start QR Session</Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader><CardTitle>Active & Recent QR Sessions</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {sessions.map((s) => (
                <div key={s._id} className="rounded-xl border border-[var(--theme-border)] p-4 flex items-center gap-4">
                  {s.qrDataUrl && <img src={s.qrDataUrl} alt={s.token} className="h-20 w-20 rounded-lg bg-white p-1 shrink-0" />}
                  <div className="min-w-0 text-xs space-y-1">
                    <p className="font-mono font-bold text-[var(--theme-primary)]">{s.token}</p>
                    <p className="font-semibold">{s.subjectId?.code} · {s.sectionId?.name}</p>
                    <p className="text-[var(--theme-text-muted)]">{s.markedStudentIds?.length || 0} checked in</p>
                    <p className="text-[var(--theme-text-muted)]">Expires: {new Date(s.expiresAt).toLocaleTimeString()}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'checkin' && isStudent && (
        <Card className="max-w-md">
          <CardHeader><CardTitle>Student QR Attendance Check-In</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCheckIn} className="space-y-4">
              <div>
                <Label required>Session QR Token</Label>
                <Input value={qrTokenInput} onChange={(e) => setQrTokenInput(e.target.value)} placeholder="e.g. QR-A1B2C3D4" required />
              </div>
              <Button type="submit" className="w-full"><ScanLine className="h-4 w-4" /> Verify & Mark Attendance</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === 'biometric' && !isStudent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-5">
            <CardHeader><CardTitle>Import Biometric Device Punches</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleBiometricImport} className="space-y-3">
                <div>
                  <Label>Map to Subject</Label>
                  <Select value={bioSubjectId} onChange={(e) => setBioSubjectId(e.target.value)}>
                    {subjects.map((s) => <option key={s._id} value={s._id}>{s.code} - {s.name}</option>)}
                  </Select>
                </div>
                <div>
                  <Label required>Admission IDs (One per line)</Label>
                  <Textarea value={bioPunchesText} onChange={(e) => setBioPunchesText(e.target.value)} rows={5} />
                </div>
                <Button type="submit" className="w-full">Sync Device Batch</Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader><CardTitle>Recent Biometric Logs</CardTitle></CardHeader>
            <CardContent className="divide-y divide-[var(--theme-border)] max-h-80 overflow-y-auto text-xs">
              {biometricLogs.map((b) => (
                <div key={b._id} className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold">{b.studentId?.name || b.admissionNumber}</p>
                    <p className="text-[var(--theme-text-muted)]">{b.deviceId} · {formatDate(b.punchTime)}</p>
                  </div>
                  <StatusBadge status={b.status === 'unmatched' ? 'rejected' : b.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'corrections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {isStudent && (
            <Card className="lg:col-span-4">
              <CardHeader><CardTitle>Request Correction / OD</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={handleSubmitCorrection} className="space-y-3">
                  <div>
                    <Label>Subject</Label>
                    <Select value={corrForm.subjectId} onChange={(e) => setCorrForm({ ...corrForm, subjectId: e.target.value })}>
                      {subjects.map((s) => <option key={s._id} value={s._id}>{s.code} - {s.name}</option>)}
                    </Select>
                  </div>
                  <div><Label>Date</Label><Input type="date" value={corrForm.dateKey} onChange={(e) => setCorrForm({ ...corrForm, dateKey: e.target.value })} /></div>
                  <div>
                    <Label>Requested Status</Label>
                    <Select value={corrForm.requestedStatus} onChange={(e) => setCorrForm({ ...corrForm, requestedStatus: e.target.value })}>
                      <option value="on_duty">On Duty (OD)</option>
                      <option value="leave">Medical / Approved Leave</option>
                      <option value="present">Present</option>
                    </Select>
                  </div>
                  <div><Label required>Reason</Label><Textarea required value={corrForm.reason} onChange={(e) => setCorrForm({ ...corrForm, reason: e.target.value })} /></div>
                  <Button type="submit" className="w-full">Submit Request</Button>
                </form>
              </CardContent>
            </Card>
          )}

          <Card className={isStudent ? 'lg:col-span-8' : 'lg:col-span-12'}>
            <CardHeader><CardTitle>Correction Requests & Approval Queue</CardTitle></CardHeader>
            <CardContent className="divide-y divide-[var(--theme-border)]">
              {corrections.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--theme-text-muted)]">No correction requests found.</p>
              ) : (
                corrections.map((c) => (
                  <div key={c._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-sm">{c.studentId?.name} ({c.subjectId?.code} · {c.dateKey})</p>
                      <p className="text-[var(--theme-text-muted)]">Requested: {c.requestedStatus.toUpperCase()} — {c.reason}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={c.status} />
                      {canApprove && c.status === 'pending' && (
                        <>
                          <Button size="xs" variant="success" onClick={() => handleReviewCorrection(c._id, 'approved')}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </Button>
                          <Button size="xs" variant="danger" onClick={() => handleReviewCorrection(c._id, 'rejected')}>
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
