import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ChevronDown, ChevronLeft, GraduationCap, X } from 'lucide-react';
import { NAVIGATION_ITEMS } from '@/config/navigation';
import { usePermission } from './PermissionGuard';
import { setMobileSidebarOpen, toggleSidebar } from '@/store/uiSlice';
import { cn } from '@/lib/utils';

export function AppSidebar() {
  const { can, hasRole } = usePermission();
  const { sidebarCollapsed, mobileSidebarOpen } = useSelector((state) => state.ui);
  const dispatch = useDispatch();
  const location = useLocation();
  const [openGroups, setOpenGroups] = useState({ 'campus-services': false });

  const isAllowed = (item) => {
    if (item.alwaysVisible) return true;
    if (item.roles && item.roles.length > 0 && !hasRole(...item.roles)) return false;
    if (item.module && item.action && !can(item.module, item.action)) return false;
    return true;
  };

  const visibleNav = NAVIGATION_ITEMS.map((item) => {
    if (item.children) {
      const visibleChildren = item.children.filter(isAllowed);
      if (!visibleChildren.length) return null;
      return { ...item, children: visibleChildren };
    }
    return isAllowed(item) ? item : null;
  }).filter(Boolean);

  const renderContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 py-5 border-b border-[var(--theme-border)]">
        <NavLink
          to="/dashboard"
          onClick={() => isMobile && dispatch(setMobileSidebarOpen(false))}
          className="flex items-center gap-3 min-w-0"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl gradient-pill text-white shadow-lg">
            <GraduationCap className="h-5 w-5" />
          </div>
          {(!sidebarCollapsed || isMobile) && (
            <div className="min-w-0">
              <p className="text-base font-bold tracking-tight text-[var(--theme-text)] leading-tight">
                EduNexus
              </p>
              <p className="text-[10px] font-medium text-[var(--theme-text-muted)] truncate">
                Student Management System
              </p>
            </div>
          )}
        </NavLink>

        {isMobile ? (
          <button
            type="button"
            onClick={() => dispatch(setMobileSidebarOpen(false))}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => dispatch(toggleSidebar())}
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Toggle sidebar"
          >
            <ChevronLeft
              className={cn('h-4 w-4 transition-transform', sidebarCollapsed && 'rotate-180')}
            />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleNav.map((item) => {
          const Icon = item.icon;

          if (item.children) {
            const isOpen = openGroups[item.key];
            const childActive = item.children.some((c) => location.pathname.startsWith(c.to));
            return (
              <div key={item.key} className="space-y-1">
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                  }
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all cursor-pointer',
                    childActive
                      ? 'text-[var(--theme-secondary)] bg-[var(--theme-primary-soft)]'
                      : 'text-[var(--theme-text-muted)] theme-hover-nav'
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    {(!sidebarCollapsed || isMobile) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>
                  {(!sidebarCollapsed || isMobile) && (
                    <ChevronDown
                      className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-180')}
                    />
                  )}
                </button>
                {isOpen && (!sidebarCollapsed || isMobile) && (
                  <div className="ml-4 pl-3 border-l border-slate-200 dark:border-white/10 space-y-1">
                    {item.children.map((child) => {
                      const ChildIcon = child.icon;
                      return (
                        <NavLink
                          key={child.key}
                          to={child.to}
                          onClick={() => isMobile && dispatch(setMobileSidebarOpen(false))}
                          className={({ isActive }) =>
                            cn(
                              'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-all',
                              isActive
                                ? 'gradient-pill text-white'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white'
                            )
                          }
                        >
                          <ChildIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>{child.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <NavLink
              key={item.key}
              to={item.to}
              onClick={() => isMobile && dispatch(setMobileSidebarOpen(false))}
              title={sidebarCollapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all',
                  isActive
                    ? 'gradient-pill text-white'
                    : 'text-[var(--theme-text-muted)] theme-hover-nav'
                )
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 glass-sidebar transition-all duration-200 sticky top-0 h-screen z-30',
          sidebarCollapsed ? 'w-20' : 'w-64'
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => dispatch(setMobileSidebarOpen(false))}
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
          />
          <aside className="relative z-10 w-68 max-w-[85vw] glass-sidebar h-full shadow-2xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
