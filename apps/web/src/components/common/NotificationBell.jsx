import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '@/lib/apiClient';
import { setUnreadNotifications } from '@/store/uiSlice';
import { formatDate } from '@edunexus/shared';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const unread = useSelector((state) => state.ui.unreadNotifications);
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const loadNotifications = async () => {
    if (!isAuthenticated) return;
    try {
      const res = await apiClient.get('/communication/notifications?limit=6');
      const list = res.data?.data?.notifications || [];
      const unreadCount = res.data?.data?.unreadCount ?? list.filter((n) => !n.isRead).length;
      setItems(list);
      dispatch(setUnreadNotifications(unreadCount));
    } catch {
      // Quietly handle if notification service is unavailable
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 60000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  const markAllRead = async () => {
    try {
      await apiClient.patch('/communication/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      dispatch(setUnreadNotifications(0));
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((p) => !p);
          if (!open) loadNotifications();
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-[#635BFF]/40 transition-colors cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="h-4.5 w-4.5" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 glass-card-elevated rounded-2xl shadow-2xl z-40 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 px-4 py-3">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Notifications
            </span>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#8B5CF6] hover:underline cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-200/60 dark:divide-white/[0.06]">
            {items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                You are all caught up!
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n._id}
                  onClick={() => {
                    setOpen(false);
                    navigate(n.link || '/notifications');
                  }}
                  className={`px-4 py-3 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-white/5 transition-colors ${
                    !n.isRead ? 'bg-[#635BFF]/5' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {n.title}
                    </p>
                    {!n.isRead && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#635BFF]" />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {n.message}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">{formatDate(n.createdAt)}</p>
                </div>
              ))
            )}
          </div>
          <div className="border-t border-slate-200/70 dark:border-white/10 p-2 text-center">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/notifications');
              }}
              className="text-xs font-semibold text-[#8B5CF6] hover:underline cursor-pointer"
            >
              View all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
