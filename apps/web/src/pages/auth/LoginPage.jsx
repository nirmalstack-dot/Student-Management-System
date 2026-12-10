import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  KeyRound,
} from 'lucide-react';
import { loginSchema, forgotPasswordSchema, resetPasswordSchema } from '@edunexus/validators';
import { loginUser, clearAuthError } from '@/store/authSlice';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/FormControls';
import { Dialog } from '@/components/ui/Dialog';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'superadmin@edunexus.edu', password: 'Password@123' },
  { label: 'Admin', email: 'admin@edunexus.edu', password: 'Password@123' },
  { label: 'Sub Admin', email: 'subadmin@edunexus.edu', password: 'Password@123' },
  { label: 'HOD (CSE)', email: 'hod.cse@edunexus.edu', password: 'Password@123' },
  { label: 'Staff', email: 'staff.cse@edunexus.edu', password: 'Password@123' },
  { label: 'Student', email: 'student1@edunexus.edu', password: 'Password@123' },
  { label: 'Parent', email: 'parent@edunexus.edu', password: 'Password@123' },
];

export function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAuthenticated, loading, error } = useSelector((state) => state.auth);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [devResetToken, setDevResetToken] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const forgotForm = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const resetForm = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: '', newPassword: '' },
  });

  if (isAuthenticated) {
    const from = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={from} replace />;
  }

  const onSubmit = async (values) => {
    dispatch(clearAuthError());
    const action = await dispatch(loginUser(values));
    if (loginUser.fulfilled.match(action)) {
      toast.success('Welcome to EduNexus', `Signed in as ${action.payload.name}`);
      navigate('/dashboard', { replace: true });
    } else {
      toast.error('Authentication Failed', action.payload || 'Invalid credentials');
    }
  };

  const handleForgotSubmit = async (values) => {
    try {
      const res = await apiClient.post('/auth/forgot-password', values);
      const token = res.data?.data?.resetToken;
      if (token) {
        setDevResetToken(token);
        resetForm.setValue('token', token);
      }
      toast.info('Reset Request Sent', res.data?.message);
      setResetMode(true);
    } catch (err) {
      toast.error('Error', getErrorMessage(err));
    }
  };

  const handleResetSubmit = async (values) => {
    try {
      const res = await apiClient.post('/auth/reset-password', values);
      toast.success('Password Reset', res.data?.message);
      setForgotOpen(false);
      setResetMode(false);
      setDevResetToken('');
    } catch (err) {
      toast.error('Reset Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="min-h-screen edunexus-canvas flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left Brand Showcase */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          className="hidden lg:flex lg:col-span-6 flex-col justify-between p-8 space-y-8"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl gradient-pill text-white shadow-xl">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                EduNexus
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Enterprise College Management ERP
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#635BFF]/30 bg-[#635BFF]/10 px-3 py-1 text-xs font-semibold text-[#8B5CF6]">
              <Sparkles className="h-3.5 w-3.5" />
              Unified Academic & Institutional Intelligence
            </span>
            <h2 className="text-4xl font-extrabold leading-tight text-slate-900 dark:text-white">
              Orchestrate your entire campus with{' '}
              <span className="gradient-text">zero-trust RBAC</span> & real-time analytics.
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Manage admissions, faculty workloads, daily attendance, multi-stage exam verification,
              automated CGPA results, fee collections, and campus operations in one unified platform.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { label: '6 Hierarchical Roles', desc: 'Department & ownership scoped' },
              { label: 'Audit-Ready Ledger', desc: 'Immutable academic & fee logs' },
              { label: 'JWT Rotation', desc: 'Session & reuse detection' },
              { label: 'Automated Results', desc: 'SGPA / CGPA & transcripts' },
            ].map((item) => (
              <div key={item.label} className="glass-card rounded-xl p-3.5">
                <p className="text-xs font-bold text-slate-900 dark:text-white">{item.label}</p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Login Form */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="lg:col-span-6"
        >
          <div className="glass-card-elevated rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center gap-3 lg:hidden mb-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-pill text-white">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900 dark:text-white">EduNexus ERP</h1>
                <p className="text-xs text-slate-400">Enterprise College Platform</p>
              </div>
            </div>

            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Sign in to EduNexus</h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Enter your institutional credentials to access your role workspace.
              </p>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-400">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <Label htmlFor="email" required>
                  Institutional Email
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@edunexus.edu"
                    className="pl-10"
                    error={errors.email}
                    {...register('email')}
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" required>
                    Password
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(false);
                      setForgotOpen(true);
                    }}
                    className="text-xs font-medium text-[#8B5CF6] hover:underline mb-1.5 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    className="pl-10 pr-10"
                    error={errors.password}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" loading={loading} className="w-full h-11 text-sm font-semibold">
                <ShieldCheck className="h-4 w-4" />
                Sign In Securely
              </Button>
            </form>

            {/* Quick Role Prefill for Seeded Environment */}
            <div className="mt-6 pt-5 border-t border-slate-200/70 dark:border-white/10">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Quick Fill Seeded Role Credentials
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setValue('email', acc.email);
                      setValue('password', acc.password);
                    }}
                    className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.03] px-2.5 py-2 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-[#635BFF]/60 hover:text-[#8B5CF6] transition-colors cursor-pointer truncate"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Forgot / Reset Password Dialog */}
      <Dialog
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={resetMode ? 'Reset Your Password' : 'Forgot Password'}
        description={
          resetMode
            ? 'Enter the reset token and your new secure password.'
            : 'Enter your email address to generate a password reset token.'
        }
        maxWidth="max-w-md"
      >
        {!resetMode ? (
          <form onSubmit={forgotForm.handleSubmit(handleForgotSubmit)} className="space-y-4">
            <div>
              <Label required>Account Email</Label>
              <Input
                type="email"
                placeholder="you@edunexus.edu"
                {...forgotForm.register('email')}
              />
              {forgotForm.formState.errors.email && (
                <p className="mt-1 text-xs text-rose-400">
                  {forgotForm.formState.errors.email.message}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setForgotOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Generate Reset Token</Button>
            </div>
          </form>
        ) : (
          <form onSubmit={resetForm.handleSubmit(handleResetSubmit)} className="space-y-4">
            {devResetToken && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
                <p className="font-semibold flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5" /> Dev Reset Token Auto-Filled
                </p>
                <p className="mt-1 break-all opacity-80">{devResetToken}</p>
              </div>
            )}
            <div>
              <Label required>Reset Token</Label>
              <Input {...resetForm.register('token')} />
            </div>
            <div>
              <Label required>New Password</Label>
              <Input type="password" placeholder="Min 8 chars, upper + digit" {...resetForm.register('newPassword')} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetMode(false)}>
                Back
              </Button>
              <Button type="submit">Reset Password</Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
