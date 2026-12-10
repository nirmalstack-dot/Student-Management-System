import { useState } from 'react';
import { Bot, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { ROLES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/FormControls';

export function AiAssistantPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudentOrParent = hasRole(ROLES.STUDENT, ROLES.PARENT);

  const starterPrompts = isStudentOrParent
    ? [
        'Show my attendance',
        'Explain my published results',
        'Show upcoming exams',
        'Show pending assignments',
      ]
    : [
        'Show pending fee students',
        'Which department has the lowest attendance?',
        'Generate academic performance summary',
        'Find students with pending assignments',
      ];

  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      answer:
        'Hello! I am the EduNexus RBAC-Scoped AI Assistant. Ask me about attendance, published results, pending fees, assignments, or departmental analytics within your permitted role scope.',
      cards: [],
      tableData: [],
      suggestedFollowUps: starterPrompts,
    },
  ]);

  const askQuery = async (text) => {
    const q = (text || prompt).trim();
    if (!q) return;
    setPrompt('');
    setMessages((prev) => [...prev, { role: 'user', answer: q }]);
    setLoading(true);
    try {
      const res = await apiClient.post('/ai-assistant/query', { prompt: q });
      setMessages((prev) => [...prev, { role: 'assistant', ...res.data.data }]);
    } catch (err) {
      toast.error('Query Failed', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="EduNexus AI Assistant"
        description="RBAC-enforced institutional assistant querying live MongoDB academic, fee, and attendance records."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'AI Assistant' }]}
      />

      <Card className="flex flex-col min-h-[540px]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-[var(--theme-primary)]" /> Intelligent ERP Copilot
          </CardTitle>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" /> RBAC Permission Enforced
          </span>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-3xl rounded-2xl p-4 text-xs sm:text-sm space-y-3 ${
                    m.role === 'user'
                      ? 'gradient-pill text-white'
                      : 'border border-[var(--theme-border)] bg-white/40 dark:bg-white/[0.03] text-[var(--theme-text)]'
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-line">{m.answer}</p>

                  {m.cards?.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {m.cards.map((c, ci) => (
                        <div key={ci} className="rounded-xl border border-[var(--theme-border)] p-2.5 bg-black/10">
                          <p className="text-[10px] text-[var(--theme-text-muted)] uppercase">{c.label}</p>
                          <p className="text-sm font-bold">{c.value}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.tableData?.length > 0 && (
                    <div className="overflow-x-auto rounded-xl border border-[var(--theme-border)]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--theme-border)] bg-white/5">
                            {Object.keys(m.tableData[0]).map((col) => (
                              <th key={col} className="px-3 py-2 font-semibold">{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--theme-border)]">
                          {m.tableData.map((row, ri) => (
                            <tr key={ri}>
                              {Object.values(row).map((val, vi) => (
                                <td key={vi} className="px-3 py-2">{String(val)}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {m.suggestedFollowUps?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {m.suggestedFollowUps.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => askQuery(sug)}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--theme-primary)]/40 bg-[var(--theme-primary-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--theme-primary)] hover:opacity-80 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" /> {sug}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuery();
            }}
            className="flex gap-2.5 pt-3 border-t border-[var(--theme-border)]"
          >
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask EduNexus AI (e.g. Show pending fee students, Show my attendance)..."
              disabled={loading}
            />
            <Button type="submit" loading={loading}>
              <Send className="h-4 w-4" /> Ask
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
