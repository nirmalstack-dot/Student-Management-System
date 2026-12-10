import { useEffect, useState } from 'react';
import { Award, Briefcase, Code2, ExternalLink, Github, Linkedin, Printer, Save } from 'lucide-react';
import { ROLES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Textarea } from '@/components/ui/FormControls';
import { Badge } from '@/components/ui/Badge';

export function PortfolioPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);

  const [studentInfo, setStudentInfo] = useState(null);
  const [cgpa, setCgpa] = useState(null);
  const [directory, setDirectory] = useState([]);
  const [form, setForm] = useState({
    headline: '',
    bio: '',
    skillsText: 'React, Node.js, MongoDB, Python',
    githubUrl: '',
    linkedinUrl: '',
    projects: [],
    internships: [],
    certifications: [],
    achievementsText: '',
  });
  const [newProj, setNewProj] = useState({ title: '', techStack: '', description: '' });
  const [newIntern, setNewIntern] = useState({ company: '', role: '', duration: '' });

  const loadPortfolio = async () => {
    try {
      const res = await apiClient.get('/portfolio');
      const d = res.data.data;
      if (d.list) {
        setDirectory(d.list);
        return;
      }
      setStudentInfo(d.student);
      setCgpa(d.cgpa);
      if (d.portfolio) {
        setForm({
          headline: d.portfolio.headline || '',
          bio: d.portfolio.bio || '',
          skillsText: (d.portfolio.skills || []).join(', '),
          githubUrl: d.portfolio.githubUrl || '',
          linkedinUrl: d.portfolio.linkedinUrl || '',
          projects: d.portfolio.projects || [],
          internships: d.portfolio.internships || [],
          certifications: d.portfolio.certifications || [],
          achievementsText: (d.portfolio.achievements || []).join('\n'),
        });
      }
    } catch (err) {
      toast.error('Load Failed', getErrorMessage(err));
    }
  };

  useEffect(() => {
    loadPortfolio();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await apiClient.put('/portfolio', {
        headline: form.headline,
        bio: form.bio,
        skills: form.skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        githubUrl: form.githubUrl,
        linkedinUrl: form.linkedinUrl,
        projects: form.projects,
        internships: form.internships,
        certifications: form.certifications,
        achievements: form.achievementsText.split('\n').map((s) => s.trim()).filter(Boolean),
      });
      toast.success('Portfolio Saved', 'Your digital portfolio & resume have been updated');
      loadPortfolio();
    } catch (err) {
      toast.error('Save Failed', getErrorMessage(err));
    }
  };

  if (!isStudent) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Student Digital Portfolios"
          description="Browse verified student projects, internships, skills, and placement resumes."
          breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Portfolios' }]}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {directory.length === 0 ? (
            <p className="text-xs text-[var(--theme-text-muted)]">No student portfolios created yet.</p>
          ) : (
            directory.map((p) => (
              <Card key={p._id}>
                <CardHeader>
                  <div>
                    <CardTitle>{p.studentId?.name}</CardTitle>
                    <p className="text-xs text-[var(--theme-text-muted)]">{p.headline}</p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {(p.skills || []).map((sk) => <Badge key={sk} variant="primary">{sk}</Badge>)}
                  </div>
                  <p className="text-[var(--theme-text-muted)]">{p.projects?.length || 0} Projects · {p.internships?.length || 0} Internships</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Digital Portfolio & Resume Builder"
        description="Showcase your skills, projects, internships, certifications, and export an instant printable resume."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'My Portfolio' }]}
        actions={
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print / Export Resume
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Editor */}
        <Card className="lg:col-span-6">
          <CardHeader><CardTitle>Edit Portfolio Details</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div><Label>Headline</Label><Input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} placeholder="Full-Stack Engineer | B.Tech CSE" /></div>
              <div><Label>Bio / Summary</Label><Textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></div>
              <div><Label>Skills (comma-separated)</Label><Input value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>GitHub URL</Label><Input value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} /></div>
                <div><Label>LinkedIn URL</Label><Input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} /></div>
              </div>

              <div className="rounded-xl border border-[var(--theme-border)] p-3 space-y-2">
                <Label>Add Project</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Project Title" value={newProj.title} onChange={(e) => setNewProj({ ...newProj, title: e.target.value })} />
                  <Input placeholder="Tech Stack" value={newProj.techStack} onChange={(e) => setNewProj({ ...newProj, techStack: e.target.value })} />
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    if (!newProj.title.trim()) return;
                    setForm((p) => ({ ...p, projects: [...p.projects, newProj] }));
                    setNewProj({ title: '', techStack: '', description: '' });
                  }}
                >
                  + Add Project
                </Button>
              </div>

              <div className="rounded-xl border border-[var(--theme-border)] p-3 space-y-2">
                <Label>Add Internship</Label>
                <div className="grid grid-cols-3 gap-2">
                  <Input placeholder="Company" value={newIntern.company} onChange={(e) => setNewIntern({ ...newIntern, company: e.target.value })} />
                  <Input placeholder="Role" value={newIntern.role} onChange={(e) => setNewIntern({ ...newIntern, role: e.target.value })} />
                  <Input placeholder="Duration" value={newIntern.duration} onChange={(e) => setNewIntern({ ...newIntern, duration: e.target.value })} />
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    if (!newIntern.company.trim()) return;
                    setForm((p) => ({ ...p, internships: [...p.internships, newIntern] }));
                    setNewIntern({ company: '', role: '', duration: '' });
                  }}
                >
                  + Add Internship
                </Button>
              </div>

              <div><Label>Achievements (one per line)</Label><Textarea value={form.achievementsText} onChange={(e) => setForm({ ...form, achievementsText: e.target.value })} /></div>
              <Button type="submit" className="w-full"><Save className="h-4 w-4" /> Save Digital Portfolio</Button>
            </form>
          </CardContent>
        </Card>

        {/* Live Resume Preview */}
        <Card className="lg:col-span-6" elevated>
          <CardHeader>
            <div>
              <CardTitle className="text-xl">{studentInfo?.name || 'Student Resume'}</CardTitle>
              <p className="text-xs text-[var(--theme-primary)] font-semibold">{form.headline}</p>
            </div>
            {cgpa && <Badge variant="success">CGPA: {cgpa}</Badge>}
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-3 text-[var(--theme-text-muted)]">
              <span>{studentInfo?.email}</span>
              <span>{studentInfo?.phone}</span>
              {form.githubUrl && <a href={form.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--theme-primary)]"><Github className="h-3.5 w-3.5" /> GitHub <ExternalLink className="h-3 w-3" /></a>}
              {form.linkedinUrl && <a href={form.linkedinUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--theme-primary)]"><Linkedin className="h-3.5 w-3.5" /> LinkedIn</a>}
            </div>

            {form.bio && <p className="leading-relaxed">{form.bio}</p>}

            <div>
              <p className="font-bold uppercase tracking-wider text-[11px] text-[var(--theme-text-muted)] mb-1.5">Technical Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {form.skillsText.split(',').map((s) => s.trim()).filter(Boolean).map((sk) => (
                  <Badge key={sk} variant="purple">{sk}</Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="font-bold uppercase tracking-wider text-[11px] text-[var(--theme-text-muted)] mb-1.5 flex items-center gap-1"><Code2 className="h-3.5 w-3.5" /> Projects ({form.projects.length})</p>
              <div className="space-y-2">
                {form.projects.map((pr, i) => (
                  <div key={i} className="rounded-xl border border-[var(--theme-border)] p-2.5">
                    <p className="font-semibold">{pr.title}</p>
                    <p className="text-[var(--theme-text-muted)]">{pr.techStack}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="font-bold uppercase tracking-wider text-[11px] text-[var(--theme-text-muted)] mb-1.5 flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" /> Internships ({form.internships.length})</p>
              <div className="space-y-2">
                {form.internships.map((inItem, i) => (
                  <div key={i} className="rounded-xl border border-[var(--theme-border)] p-2.5">
                    <p className="font-semibold">{inItem.role} — {inItem.company}</p>
                    <p className="text-[var(--theme-text-muted)]">{inItem.duration}</p>
                  </div>
                ))}
              </div>
            </div>

            {form.achievementsText.trim() && (
              <div>
                <p className="font-bold uppercase tracking-wider text-[11px] text-[var(--theme-text-muted)] mb-1 flex items-center gap-1"><Award className="h-3.5 w-3.5" /> Achievements</p>
                <ul className="list-disc pl-4 space-y-1">
                  {form.achievementsText.split('\n').filter(Boolean).map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
