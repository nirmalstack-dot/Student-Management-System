import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Settings, User, Shield } from 'lucide-react';
import { logoutUser } from '@/store/authSlice';
import { ROLE_LABELS } from '@edunexus/constants';

export function ProfileDropdown() {
  const [open, setOpen] = useState(false);
  const user = useSelector((state) => state.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const initial = (user?.name || 'U').charAt(0).toUpperCase();
  const roleKey = user?.role?.key || user?.roleKey;
  const roleLabel = user?.role?.name || ROLE_LABELS[roleKey] || 'User';

  const handleLogout = async () => {
    setOpen(false);
    await dispatch(logoutUser());
    navigate('/login');
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] px-2.5 py-1.5 hover:border-[#635BFF]/40 transition-colors cursor-pointer"
      >
        <div className="flex h-7 w-7 items-center justify-center rounded-full gradient-pill text-xs font-bold text-white">
          {initial}
        </div>
        <div className="hidden sm:block text-left">
          <p className="text-xs font-semibold text-slate-900 dark:text-white leading-none">
            {user?.name?.split(' ')[0] || roleLabel}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 leading-none">
            {roleLabel}
          </p>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div
          onMouseLeave={() => setOpen(false)}
          className="absolute right-0 mt-2 w-56 glass-card-elevated rounded-2xl p-2 shadow-2xl z-40"
        >
          <div className="border-b border-slate-200/70 dark:border-white/10 px-3 py-2.5 mb-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {user?.name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user?.email}
            </p>
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#635BFF]/15 px-2 py-0.5 text-[10px] font-semibold text-[#8B5CF6]">
              <Shield className="h-2.5 w-2.5" />
              {roleLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/settings?tab=profile');
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <User className="h-3.5 w-3.5" />
            My Profile & Sessions
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/settings');
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Settings className="h-3.5 w-3.5" />
            Settings
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
}
