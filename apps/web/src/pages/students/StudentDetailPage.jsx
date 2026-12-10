import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FileText, GraduationCap, QrCode, TrendingUp, UserCheck } from 'lucide-react';
import { ACTIONS, MODULES } from '@edunexus/constants';
import { formatCurrency, formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/EmptyAndErrorState';
import { FileUploader } from '@/components/common/ExportAndUpload';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { FormDialog } from '@/components/common/Dialogs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';

export function StudentDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [docTitle, setDocTitle] = useState('');
  const [transitionOpen, setTransitionOpen] = useState(false);
  const [targetStatus, setTargetStatus] = useState('alumni');
  const [reason, setReason] = useState('');

  const loadDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get(`/students/${id}`);
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [id]);

  const handleUploadDocument = async () => {
    if (!uploadFile) return;
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('title', docTitle || uploadFile.name);
      await apiClient.post(`/students/${id}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Document Uploaded', 'Saved to student academic record');
      setUploadFile(null);
      setDocTitle('');
      loadDetails();
    } catch (err) {
      toast.error('Upload Failed', getErrorMessage(err));
    }
  };

  const handleTransition = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post(`/students/${id}/transition`, {
        targetStatus,
        reason,
      });
      toast.success('Status Updated', res.data.message);
      setTransitionOpen(false);
      loadDetails();
    } catch (err) {
      toast.error('Transition Failed', getErrorMessage(err));
    }
  };

  if (loading) return <LoadingSkeleton rows={8} />;
  if (error) return <ErrorState description={error} onRetry={loadDetails} />;

  const { student, enrollments, documents, attendanceStats, results, payments, idCardQr } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={student.name}
        description={`${student.admissionNumber} · ${student.courseId?.name} · Semester ${student.semesterNumber}`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Students', to: '/students' },
          { label: student.admissionNumber },
        ]}
        actions={
          <PermissionGuard module={MODULES.STUDENTS} action={ACTIONS.UPDATE}>
            <Button variant="outline" size="sm" onClick={() => setTransitionOpen(true)}>
              <TrendingUp className="h-4 w-4" /> Transfer / Alumni
            </Button>
          </PermissionGuard>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile & Digital QR ID Card */}
        <Card className="lg:col-span-4" elevated>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#8B5CF6]" /> Digital Student ID Card
            </CardTitle>
            <StatusBadge status={student.status} />
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="rounded-2xl border border-[#635BFF]/30 bg-gradient-to-br from-[#635BFF]/20 via-[#0B1020] to-[#8B5CF6]/20 p-5 text-white shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-5 w-5 text-sky-400" />
                  <span className="text-xs font-bold tracking-wider uppercase">EduNexus Campus ID</span>
                </div>
                <span className="font-mono text-xs text-sky-300">{student.admissionNumber}</span>
              </div>
              <div className="flex items-center gap-4">
                {idCardQr && (
                  <img
                    src={idCardQr}
                    alt="Student QR ID"
                    className="h-24 w-24 rounded-xl bg-white p-1.5 shrink-0"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <p className="text-base font-bold truncate">{student.name}</p>
                  <p className="text-xs text-slate-300 truncate">{student.departmentId?.name}</p>
                  <p className="text-xs text-slate-300">
                    {student.courseId?.code} · Sem {student.semesterNumber}
                  </p>
                  <p className="text-[11px] text-slate-400">Blood: {student.bloodGroup || 'N/A'}</p>
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-slate-400">Email</span><span>{student.email}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Phone</span><span>{student.phone}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">DOB</span><span>{formatDate(student.dateOfBirth)}</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Guardian</span><span>{student.guardian?.name} ({student.guardian?.phone})</span></div>
              <div className="flex justify-between"><span className="text-slate-400">Attendance</span><span className="font-bold text-emerald-400">{attendanceStats.percentage}%</span></div>
            </div>
          </CardContent>
        </Card>

        {/* Academic History, Results, Payments & Documents */}
        <div className="lg:col-span-8 space-y-6">
          <Card>
            <CardHeader><CardTitle>Enrollment & Promotion History</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {enrollments.map((en) => (
                <div key={en._id} className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-2.5 text-xs">
                  <div>
                    <p className="font-semibold">Semester {en.semesterNumber} · {en.academicYearId?.name}</p>
                    <p className="text-slate-400">Section: {en.sectionId?.name || 'General'}</p>
                  </div>
                  <StatusBadge status={en.status} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Published Examination Results</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {results.length === 0 ? (
                <p className="text-xs text-slate-400">No published examination results yet.</p>
              ) : (
                results.map((r) => (
                  <div key={r._id} className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-xs">
                    <div>
                      <p className="font-semibold">Semester {r.semesterNumber} Transcript</p>
                      <p className="text-slate-400">SGPA: {r.sgpa} · CGPA: {r.cgpa}</p>
                    </div>
                    <StatusBadge status={r.resultStatus} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Fee Payment History</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {payments.length === 0 ? (
                <p className="text-xs text-slate-400">No fee payments recorded yet.</p>
              ) : (
                payments.map((p) => (
                  <div key={p._id} className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold font-mono">{p.receiptNumber}</p>
                      <p className="text-slate-400">{formatDate(p.paidAt)} · {p.paymentMethod.toUpperCase()}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-emerald-400">{formatCurrency(p.amountPaid)}</p>
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#8B5CF6]" /> Academic Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <PermissionGuard module={MODULES.STUDENTS} action={ACTIONS.UPDATE}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div className="space-y-2">
                    <Label>Document Title</Label>
                    <Input placeholder="e.g. 12th Marksheet" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
                    <Button size="sm" disabled={!uploadFile} onClick={handleUploadDocument}>
                      Upload File
                    </Button>
                  </div>
                  <FileUploader file={uploadFile} onFileSelect={setUploadFile} />
                </div>
              </PermissionGuard>
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div key={doc._id} className="flex items-center justify-between rounded-xl border border-white/10 px-4 py-2.5 text-xs">
                    <span>{doc.title}</span>
                    <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="text-[#8B5CF6] hover:underline">
                      Download
                    </a>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <FormDialog open={transitionOpen} onClose={() => setTransitionOpen(false)} title="Student Transfer / Alumni Transition" maxWidth="max-w-md">
        <form onSubmit={handleTransition} className="space-y-4">
          <div>
            <Label required>Target Status</Label>
            <Select value={targetStatus} onChange={(e) => setTargetStatus(e.target.value)}>
              <option value="alumni">Alumni (Graduated)</option>
              <option value="transferred">Transferred Out</option>
            </Select>
          </div>
          <div>
            <Label>Reason / Notes</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Graduation batch or transfer note" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTransitionOpen(false)}>Cancel</Button>
            <Button type="submit">Confirm Transition</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
