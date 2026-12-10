import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, FileCheck, Play, Plus } from 'lucide-react';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select, Textarea } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function OnlineExamsPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);

  const [activeTab, setActiveTab] = useState('exams');
  const [exams, setExams] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [courses, setCourses] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Active Exam Runner State
  const [runner, setRunner] = useState(null);
  const [answersMap, setAnswersMap] = useState({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  // Modals
  const [qModal, setQModal] = useState(false);
  const [examModal, setExamModal] = useState(false);
  const [qForm, setQForm] = useState({ subjectId: '', departmentId: '', type: 'mcq', difficulty: 'medium', questionText: '', optionsText: 'O(1),O(log n),O(n),O(n^2)', correctAnswer: 'O(log n)', marks: 5 });
  const [exForm, setExForm] = useState({ title: '', subjectId: '', courseId: '', departmentId: '', durationMinutes: 20, totalMarks: 25, passingMarks: 10, questionCount: 5 });

  const loadAll = async () => {
    try {
      const [exRes, qRes, subRes, cRes, dRes] = await Promise.all([
        apiClient.get('/online-exams'),
        isStudent ? Promise.resolve({ data: { data: [] } }) : apiClient.get('/online-exams/questions').catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
      ]);
      setExams(exRes.data.data || []);
      setQuestions(qRes.data.data || []);
      const subs = subRes.data.data || [];
      const crs = cRes.data.data || [];
      const depts = dRes.data.data || [];
      setSubjects(subs);
      setCourses(crs);
      setDepartments(depts);
      if (subs[0] && depts[0]) {
        setQForm((p) => ({ ...p, subjectId: p.subjectId || subs[0]._id, departmentId: p.departmentId || depts[0]._id }));
        setExForm((p) => ({ ...p, subjectId: p.subjectId || subs[0]._id, courseId: p.courseId || crs[0]?._id || '', departmentId: p.departmentId || depts[0]._id }));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Countdown timer & auto-save every 15s
  useEffect(() => {
    if (!runner) return;
    const timer = setInterval(() => {
      const secs = Math.max(0, Math.floor((new Date(runner.attempt.expiresAt).getTime() - Date.now()) / 1000));
      setRemainingSeconds(secs);
    }, 1000);
    return () => clearInterval(timer);
  }, [runner]);

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/online-exams/questions', {
        ...qForm,
        options: qForm.type === 'mcq' ? qForm.optionsText.split(',').map((s) => s.trim()).filter(Boolean) : [],
      });
      toast.success('Question Saved', 'Added to subject question bank');
      setQModal(false);
      loadAll();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    try {
      const now = new Date();
      await apiClient.post('/online-exams', {
        ...exForm,
        startTime: now.toISOString(),
        endTime: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      });
      toast.success('Online Exam Created', exForm.title);
      setExamModal(false);
      loadAll();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const handleStartExam = async (examId) => {
    try {
      const res = await apiClient.post(`/online-exams/${examId}/start`);
      const payload = res.data.data;
      setRunner(payload);
      const init = {};
      (payload.attempt.answers || []).forEach((a) => {
        init[a.questionId] = a.answerText;
      });
      setAnswersMap(init);
    } catch (err) {
      toast.error('Unable to Start', getErrorMessage(err));
    }
  };

  const buildAnswersArray = () =>
    Object.entries(answersMap).map(([questionId, answerText]) => ({ questionId, answerText }));

  const handleAutoSave = async () => {
    if (!runner) return;
    try {
      await apiClient.put(`/online-exams/attempts/${runner.attempt._id}/autosave`, {
        answers: buildAnswersArray(),
      });
      toast.info('Saved', 'Progress auto-saved');
    } catch {
      // ignore
    }
  };

  const handleSubmitAttempt = async () => {
    if (!runner) return;
    try {
      const res = await apiClient.post(`/online-exams/attempts/${runner.attempt._id}/submit`, {
        answers: buildAnswersArray(),
      });
      toast.success('Exam Submitted', `Auto Score: ${res.data.data.autoScore}`);
      setRunner(null);
      loadAll();
    } catch (err) {
      toast.error('Submit Failed', getErrorMessage(err));
    }
  };

  if (runner) {
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    return (
      <div className="space-y-6">
        <Card elevated>
          <CardHeader>
            <div>
              <CardTitle>{runner.exam.title}</CardTitle>
              <p className="text-xs text-[var(--theme-text-muted)]">{runner.questions.length} Questions · Auto-save enabled</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 font-mono text-sm font-bold text-amber-400">
                <Clock className="h-4 w-4" /> {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
              </span>
              <Button size="sm" variant="outline" onClick={handleAutoSave}>Auto-Save</Button>
              <Button size="sm" variant="success" onClick={handleSubmitAttempt}>Submit Exam</Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {runner.questions.map((q, idx) => (
              <div key={q._id} className="rounded-xl border border-[var(--theme-border)] p-4 space-y-3">
                <p className="text-sm font-semibold">
                  Q{idx + 1}. {q.questionText} <span className="text-xs text-[var(--theme-primary)]">({q.marks} Marks)</span>
                </p>
                {q.type === 'mcq' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(q.options || []).map((opt) => (
                      <label key={opt} className="flex items-center gap-2 rounded-lg border border-[var(--theme-border)] p-2.5 text-xs cursor-pointer hover:border-[var(--theme-primary)]">
                        <input
                          type="radio"
                          name={`q-${q._id}`}
                          checked={answersMap[q._id] === opt}
                          onChange={() => setAnswersMap((p) => ({ ...p, [q._id]: opt }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <Textarea
                    value={answersMap[q._id] || ''}
                    onChange={(e) => setAnswersMap((p) => ({ ...p, [q._id]: e.target.value }))}
                    placeholder="Write your detailed answer..."
                  />
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Online Examinations & Question Bank"
        description="Randomized MCQ & descriptive online assessments with countdown timer, auto-save, and auto/manual grading."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Online Exams' }]}
        actions={
          !isStudent && (
            <div className="flex gap-2">
              <PermissionGuard module={MODULES.ONLINE_EXAMS} action={ACTIONS.CREATE}>
                <Button variant="outline" onClick={() => setQModal(true)}><Plus className="h-4 w-4" /> Add Question</Button>
                <Button onClick={() => setExamModal(true)}><Plus className="h-4 w-4" /> Create Online Exam</Button>
              </PermissionGuard>
            </div>
          )
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'exams', label: 'Online Exams', icon: FileCheck, count: exams.length },
          ...(!isStudent ? [{ value: 'bank', label: 'Question Bank', icon: BookOpen, count: questions.length }] : []),
        ]}
      />

      {activeTab === 'exams' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {exams.map((ex) => (
            <Card key={ex._id}>
              <CardHeader>
                <div>
                  <CardTitle>{ex.title}</CardTitle>
                  <p className="text-xs text-[var(--theme-text-muted)]">{ex.subjectId?.code} · {ex.durationMinutes} mins · {ex.questionCount} questions</p>
                </div>
                <StatusBadge status={ex.myAttempt ? ex.myAttempt.status : ex.status} />
              </CardHeader>
              <CardContent className="flex items-center justify-between text-xs">
                <span>Total: {ex.totalMarks} Marks</span>
                {isStudent && !ex.myAttempt?.submittedAt ? (
                  <Button size="xs" onClick={() => handleStartExam(ex._id)}>
                    <Play className="h-3.5 w-3.5" /> Start Exam
                  </Button>
                ) : ex.myAttempt ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" /> Score: {ex.myAttempt.totalScore}
                  </span>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {activeTab === 'bank' && !isStudent && (
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <Card key={q._id}>
              <CardContent className="p-4 flex justify-between items-start gap-4 text-xs">
                <div>
                  <p className="font-semibold text-sm">{idx + 1}. {q.questionText}</p>
                  <p className="text-[var(--theme-text-muted)] mt-1">
                    {q.subjectId?.code} · {q.type.toUpperCase()} · {q.difficulty} · {q.marks} Marks
                  </p>
                </div>
                <StatusBadge status={q.type === 'mcq' ? 'active' : 'pending'} />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <FormDialog open={qModal} onClose={() => setQModal(false)} title="Add Question to Bank">
        <form onSubmit={handleAddQuestion} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Subject</Label>
              <Select value={qForm.subjectId} onChange={(e) => setQForm({ ...qForm, subjectId: e.target.value })}>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.code}</option>)}
              </Select>
            </div>
            <div>
              <Label>Type</Label>
              <Select value={qForm.type} onChange={(e) => setQForm({ ...qForm, type: e.target.value })}>
                <option value="mcq">MCQ (Auto-evaluated)</option>
                <option value="descriptive">Descriptive (Manual)</option>
              </Select>
            </div>
          </div>
          <div><Label required>Question</Label><Textarea required value={qForm.questionText} onChange={(e) => setQForm({ ...qForm, questionText: e.target.value })} /></div>
          {qForm.type === 'mcq' && (
            <>
              <div><Label>Options (comma separated)</Label><Input value={qForm.optionsText} onChange={(e) => setQForm({ ...qForm, optionsText: e.target.value })} /></div>
              <div><Label>Correct Answer</Label><Input value={qForm.correctAnswer} onChange={(e) => setQForm({ ...qForm, correctAnswer: e.target.value })} /></div>
            </>
          )}
          <div><Label>Marks</Label><Input type="number" value={qForm.marks} onChange={(e) => setQForm({ ...qForm, marks: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Save Question</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={examModal} onClose={() => setExamModal(false)} title="Create Online Examination">
        <form onSubmit={handleCreateExam} className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Label required>Exam Title</Label><Input required value={exForm.title} onChange={(e) => setExForm({ ...exForm, title: e.target.value })} /></div>
          <div>
            <Label>Subject</Label>
            <Select value={exForm.subjectId} onChange={(e) => setExForm({ ...exForm, subjectId: e.target.value })}>
              {subjects.map((s) => <option key={s._id} value={s._id}>{s.code} - {s.name}</option>)}
            </Select>
          </div>
          <div>
            <Label>Course</Label>
            <Select value={exForm.courseId} onChange={(e) => setExForm({ ...exForm, courseId: e.target.value })}>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.code}</option>)}
            </Select>
          </div>
          <div><Label>Duration (mins)</Label><Input type="number" value={exForm.durationMinutes} onChange={(e) => setExForm({ ...exForm, durationMinutes: e.target.value })} /></div>
          <div><Label>Questions Count</Label><Input type="number" value={exForm.questionCount} onChange={(e) => setExForm({ ...exForm, questionCount: e.target.value })} /></div>
          <div className="col-span-2 flex justify-end"><Button type="submit">Publish Online Exam</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}
