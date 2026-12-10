import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, Menu, Moon, Palette, Search, Sun } from 'lucide-react';
import { setMobileSidebarOpen, setSelectedAcademicYear, setAcademicYears } from '@/store/uiSlice';
import { useTheme } from '@/context/ThemeContext';
import { NotificationBell } from './NotificationBell';
import { ProfileDropdown } from './ProfileDropdown';
import { apiClient } from '@/lib/apiClient';

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/colleges': 'Colleges',
  '/students': 'Students',
  '/staff': 'Staff',
  '/departments': 'Departments',
  '/academics': 'Academics',
  '/attendance': 'Attendance',
  '/examinations': 'Examinations',
  '/results': 'Results',
  '/fees': 'Fees',
  '/timetable': 'Timetable',
  '/assignments': 'Assignments',
  '/reports': 'Reports',
  '/notifications': 'Notifications',
  '/rbac': 'Roles & Permissions',
  '/audit-logs': 'Audit Logs',
  '/library': 'Library',
  '/hostel': 'Hostel',
  '/transport': 'Transport',
  '/placement': 'Placement',
  '/certificates': 'Certificates',
  '/admissions': 'Admission CRM',
  '/parent-portal': 'Parent Portal',
  '/smart-attendance': 'Smart Attendance',
  '/ai-insights': 'AI Academic Insights',
  '/online-exams': 'Online Examinations',
  '/grievances': 'Grievance Portal',
  '/portfolio': 'Digital Portfolio',
  '/operations': 'Campus Operations',
  '/saas-admin': 'SaaS & Monitoring',
  '/ai-assistant': 'AI Assistant',
  '/settings': 'Settings',
};

export function AppHeader() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme, permissions, setCustomizerDrawerOpen } = useTheme();
  const { academicYears, selectedAcademicYear } = useSelector((state) => state.ui);
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isAuthenticated || academicYears.length > 0) return;
    apiClient
      .get('/academics/years')
      .then((res) => {
        const years = res.data?.data?.academicYears || res.data?.data || [];
        if (Array.isArray(years) && years.length > 0) {
          dispatch(setAcademicYears(years));
        }
      })
      .catch(() => {});
  }, [isAuthenticated, academicYears.length, dispatch]);

  const matchedTitle =
    Object.entries(ROUTE_TITLES).find(([path]) => location.pathname.startsWith(path))?.[1] ||
    'EduNexus';

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/students?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <header className="sticky top-0 z-20 border-b border-[var(--theme-border)] bg-[var(--theme-sidebar-surface)] backdrop-blur-xl">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Mobile menu + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => dispatch(setMobileSidebarOpen(true))}
            className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border)] text-[var(--theme-text-muted)]"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="hidden sm:flex items-center gap-1.5 text-sm font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4 opacity-70" />
            <span>{matchedTitle}</span>
          </button>
        </div>

        {/* Center: Global Search Bar */}
        <form onSubmit={handleGlobalSearch} className="hidden md:flex flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--theme-text-muted)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search students, staff, departments..."
              className="h-10 w-full rounded-xl border border-[var(--theme-border)] bg-white/50 dark:bg-white/[0.04] pl-10 pr-4 text-xs sm:text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]/50"
            />
          </div>
        </form>

        {/* Right: Academic Year, Theme Studio, Theme Toggle, Bell, Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {academicYears.length > 0 && (
            <select
              value={selectedAcademicYear}
              onChange={(e) => dispatch(setSelectedAcademicYear(e.target.value))}
              aria-label="Academic Year"
              className="hidden sm:block h-10 rounded-xl border border-[var(--theme-border)] bg-white/70 dark:bg-white/[0.04] px-3 text-xs font-semibold text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)]/50"
            >
              {academicYears.map((yr) => (
                <option key={yr._id} value={yr._id} className="bg-slate-900 text-white">
                  {yr.name}
                </option>
              ))}
            </select>
          )}

          {(permissions.canEditPersonal || permissions.canEditCollege || permissions.canEditGlobal) && (
            <button
              type="button"
              onClick={() => setCustomizerDrawerOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-white/70 dark:bg-white/[0.04] text-[var(--theme-text-muted)] hover:text-[var(--theme-primary)] hover:border-[var(--theme-primary)]/50 transition-colors cursor-pointer"
              aria-label="Open theme customizer"
              title="Customize Theme"
            >
              <Palette className="h-4.5 w-4.5" />
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-white/70 dark:bg-white/[0.04] text-[var(--theme-text-muted)] hover:border-[var(--theme-primary)]/50 transition-colors cursor-pointer"
            aria-label="Toggle color theme"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
          </button>

          <NotificationBell />
          <ProfileDropdown />
        </div>
      </div>
    </header>
  );
}
