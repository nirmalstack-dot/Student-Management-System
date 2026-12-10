import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Laptop, Palette, Trash2, User } from 'lucide-react';
import { changePasswordSchema } from '@edunexus/validators';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { setUserProfile } from '@/store/authSlice';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ThemeCustomizer } from '@/components/theme/ThemeCustomizer';
import { formatDate } from '@edunexus/shared';

export function SettingsPage() {
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'appearance');
  const [sessions, setSessions] = useState([]);
  const [history, setHistory] = useState([]);
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');

  const pwForm = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab) setActiveTab(paramTab);
  }, [searchParams]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const loadSessions = async () => {
    try {
      const res = await apiClient.get('/auth/sessions');
      setSessions(res.data.data?.activeSessions || []);
      setHistory(res.data.data?.loginHistory || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.put('/auth/profile', {
        name: profileName,
        phone: profilePhone,
      });
      dispatch(setUserProfile({ ...user, ...res.data.data }));
      toast.success('Profile Saved', 'Your account details have been updated');
    } catch (err) {
      toast.error('Save Failed', getErrorMessage(err));
    }
  };

  const handleChangePassword = async (values) => {
    try {
      await apiClient.post('/auth/change-password', values);
      pwForm.reset();
      toast.success('Password Changed', 'All older sessions were revoked for security');
      loadSessions();
    } catch (err) {
      toast.error('Password Update Failed', getErrorMessage(err));
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await apiClient.delete(`/auth/sessions/${sessionId}`);
      toast.success('Session Revoked', 'The selected device session was signed out');
      loadSessions();
    } catch (err) {
      toast.error('Revoke Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure your personal appearance & theme presets, profile details, password security, and active sessions."
        breadcrumbs={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Settings', to: '/settings' },
          ...(activeTab === 'appearance' ? [{ label: 'Appearance & Theme Customization' }] : []),
        ]}
      />

      <Tabs
        activeTab={activeTab}
        onChange={handleTabChange}
        tabs={[
          { value: 'appearance', label: 'Appearance & Theme', icon: Palette },
          { value: 'profile', label: 'Profile Details', icon: User },
          { value: 'security', label: 'Password & Security', icon: KeyRound },
          { value: 'sessions', label: 'Sessions & History', icon: Laptop, count: sessions.length },
        ]}
      />

      {activeTab === 'appearance' && <ThemeCustomizer />}

      {activeTab === 'profile' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-4 w-4 text-[var(--theme-secondary)]" /> Profile Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <Label>Full Name</Label>
                <Input value={profileName} onChange={(e) => setProfileName(e.target.value)} />
              </div>
              <div>
                <Label>Email Address</Label>
                <Input value={user?.email || ''} disabled />
              </div>
              <div>
                <Label>Phone Number</Label>
                <Input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} />
              </div>
              <Button type="submit" size="sm">
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === 'security' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--theme-secondary)]" /> Security & Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={pwForm.handleSubmit(handleChangePassword)} className="space-y-4">
              <div>
                <Label required>Current Password</Label>
                <Input type="password" {...pwForm.register('currentPassword')} />
              </div>
              <div>
                <Label required>New Password</Label>
                <Input type="password" {...pwForm.register('newPassword')} />
                {pwForm.formState.errors.newPassword && (
                  <p className="mt-1 text-xs text-rose-400">
                    {pwForm.formState.errors.newPassword.message}
                  </p>
                )}
              </div>
              <Button type="submit" size="sm">
                Update Password
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === 'sessions' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Laptop className="h-4 w-4 text-[var(--theme-secondary)]" /> Active Sessions ({sessions.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 max-h-64 overflow-y-auto">
              {sessions.length === 0 ? (
                <p className="text-xs text-[var(--theme-text-muted)]">No active refresh sessions recorded.</p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--theme-border)] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--theme-text)] truncate">
                        {s.userAgent || 'Browser Session'}
                      </p>
                      <p className="text-[var(--theme-text-muted)]">
                        IP: {s.ipAddress} · Started {formatDate(s.createdAt)}
                      </p>
                    </div>
                    <Button size="xs" variant="ghost" onClick={() => handleRevokeSession(s._id)}>
                      <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Login History</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--theme-border)]">
              {history.length === 0 ? (
                <p className="text-xs text-[var(--theme-text-muted)]">No login events recorded yet.</p>
              ) : (
                history.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-medium text-[var(--theme-text)]">
                        {item.reason || 'Login attempt'} ({item.ipAddress})
                      </p>
                      <p className="text-[var(--theme-text-muted)] truncate max-w-md">
                        {item.userAgent}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <StatusBadge status={item.status === 'success' ? 'active' : 'rejected'} />
                      <span className="text-[var(--theme-text-muted)]">{formatDate(item.timestamp)}</span>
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
