import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Building2,
  CalendarCheck,
  School,
  ShieldCheck,
  Award,
  CreditCard,
  BookOpen,
  ClipboardList,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ROLES } from '@edunexus/constants';
import { formatCurrency } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useTheme } from '@/context/ThemeContext';
import { StatCard } from '@/components/common/StatCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { ErrorState } from '@/components/common/EmptyAndErrorState';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

function EventDateBox({ dateValue }) {
  const d = new Date(dateValue);
  const month = d.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  const day = String(d.getDate()).padStart(2, '0');
  return (
    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-[#635BFF]/30 bg-[#635BFF]/12 text-center">
      <span className="text-[9px] font-bold tracking-wider text-[#A78BFA]">{month}</span>
      <span className="text-base font-extrabold leading-tight text-slate-900 dark:text-white">
        {day}
      </span>
    </div>
  );
}

export function DashboardPage() {
  const user = useSelector((state) => state.auth.user);
  const selectedAcademicYear = useSelector((state) => state.ui.selectedAcademicYear);
  const { activeTheme } = useTheme();
  const primaryColor = activeTheme?.colors?.primary || '#635BFF';
  const secondaryColor = activeTheme?.colors?.secondary || '#8B5CF6';
  const accentColor = activeTheme?.colors?.accent || '#38BDF8';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get('/dashboard/stats');
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [selectedAcademicYear]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton variant="cards" />
        <LoadingSkeleton rows={6} />
      </div>
    );
  }

  if (error) {
    return <ErrorState description={error} onRetry={loadDashboard} />;
  }

  const roleKey = data?.roleKey || user?.roleKey;
  const kpis = data?.kpis || {};
  const attendanceDist = data?.attendanceDistribution || [];
  const presentPct = kpis.attendancePercentage ?? 0;

  const renderStatCards = () => {
    if (roleKey === ROLES.SUPER_ADMIN) {
      return (
        <>
          <StatCard title="Total Colleges" value={kpis.totalColleges ?? 0} icon={School} accent="indigo" delay={0} />
          <StatCard title="Platform Users" value={kpis.totalUsers ?? 0} icon={Users} accent="purple" delay={0.05} />
          <StatCard title="Total Students" value={kpis.totalStudents ?? 0} icon={BookOpen} accent="blue" delay={0.1} />
          <StatCard title="Active Roles" value={kpis.activeRoles ?? 0} icon={ShieldCheck} accent="emerald" delay={0.15} />
        </>
      );
    }

    if (roleKey === ROLES.HOD) {
      return (
        <>
          <StatCard title="Dept Students" value={kpis.departmentStudents ?? 0} icon={Users} accent="indigo" delay={0} />
          <StatCard title="Dept Faculty" value={kpis.departmentStaff ?? 0} icon={UserCheck} accent="purple" delay={0.05} />
          <StatCard title="Pending Marks Verification" value={kpis.pendingMarksCount ?? 0} icon={ClipboardList} accent="amber" delay={0.1} />
          <StatCard title="Dept Attendance" value={`${presentPct}%`} icon={CalendarCheck} accent="emerald" delay={0.15} />
        </>
      );
    }

    if (roleKey === ROLES.STAFF) {
      return (
        <>
          <StatCard title="Assigned Subjects" value={kpis.assignedSubjectsCount ?? 0} icon={BookOpen} accent="indigo" delay={0} />
          <StatCard title="Assignments Published" value={kpis.assignmentsCount ?? 0} icon={ClipboardList} accent="purple" delay={0.05} />
          <StatCard title="Pending Evaluations" value={kpis.pendingEvaluations ?? 0} icon={Award} accent="amber" delay={0.1} />
          <StatCard title="Class Attendance" value={`${presentPct}%`} icon={CalendarCheck} accent="emerald" delay={0.15} />
        </>
      );
    }

    if (roleKey === ROLES.STUDENT) {
      return (
        <>
          <StatCard title="My Attendance" value={`${presentPct}%`} icon={CalendarCheck} accent="indigo" delay={0} />
          <StatCard title="Current CGPA" value={kpis.cgpa ? kpis.cgpa.toFixed(2) : 'N/A'} icon={Award} accent="purple" delay={0.05} />
          <StatCard title="Pending Fee Due" value={formatCurrency(kpis.pendingFeeDue ?? 0)} icon={CreditCard} accent="amber" delay={0.1} />
          <StatCard title="Active Assignments" value={kpis.activeAssignments ?? 0} icon={ClipboardList} accent="blue" delay={0.15} />
        </>
      );
    }

    // Admin & Sub Admin
    return (
      <>
        <StatCard
          title="Total Students"
          value={(kpis.totalStudents ?? 0).toLocaleString()}
          icon={Users}
          accent="indigo"
          delay={0}
        />
        <StatCard
          title="Total Staff"
          value={(kpis.totalStaff ?? 0).toLocaleString()}
          icon={UserCheck}
          accent="purple"
          delay={0.05}
        />
        <StatCard
          title="Departments"
          value={kpis.totalDepartments ?? 0}
          icon={Building2}
          accent="blue"
          delay={0.1}
        />
        <StatCard
          title="Today's Attendance"
          value={`${presentPct}%`}
          subtitle={
            kpis.totalFeeCollected ? `Collected: ${formatCurrency(kpis.totalFeeCollected)}` : undefined
          }
          icon={CalendarCheck}
          accent="emerald"
          delay={0.15}
        />
      </>
    );
  };

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          {getGreeting()}, {user?.name?.split(' ')[0] || 'User'} 👋
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {roleKey === ROLES.STUDENT
            ? 'Track your attendance, published results, assignments, and campus fees in real time.'
            : roleKey === ROLES.STAFF
              ? 'Manage your assigned classes, daily attendance, coursework, and evaluations.'
              : "Here's what's happening across your campus today."}
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {renderStatCards()}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>
              {roleKey === ROLES.STUDENT
                ? 'Active Assignments & Coursework'
                : roleKey === ROLES.STAFF
                  ? 'Assigned Subjects & Weekly Schedule'
                  : 'Student Enrollment Overview'}
            </CardTitle>
            {data?.enrollmentTrend && (
              <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accentColor }} /> This Year
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: secondaryColor }} /> Last Year
                </span>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {data?.enrollmentTrend ? (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.enrollmentTrend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="thisYearGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={accentColor} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="lastYearGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={secondaryColor} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={secondaryColor} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                    <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'rgba(15, 23, 42, 0.92)',
                        border: `1px solid ${primaryColor}`,
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="thisYear"
                      name="This Year"
                      stroke={accentColor}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#thisYearGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="lastYear"
                      name="Last Year"
                      stroke={secondaryColor}
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#lastYearGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : roleKey === ROLES.STAFF ? (
              <div className="space-y-3">
                {(data?.assignedSubjects || []).length === 0 ? (
                  <p className="text-sm text-slate-400">No subjects assigned yet.</p>
                ) : (
                  data.assignedSubjects.map((sub) => (
                    <div
                      key={sub._id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-white/10 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {sub.code} — {sub.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {sub.courseId?.name} · Semester {sub.semesterNumber} · {sub.credits} Credits
                        </p>
                      </div>
                      <Link to="/attendance" className="text-xs font-semibold text-[#8B5CF6] hover:underline">
                        Mark Attendance →
                      </Link>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {(data?.assignments || []).length === 0 ? (
                  <p className="text-sm text-slate-400">No pending assignments at the moment.</p>
                ) : (
                  data.assignments.map((asg) => (
                    <div
                      key={asg._id}
                      className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-white/10 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {asg.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {asg.subjectId?.code} · Due {new Date(asg.dueDate).toLocaleDateString()}
                        </p>
                      </div>
                      <Link to="/assignments" className="text-xs font-semibold text-[#8B5CF6] hover:underline">
                        Open →
                      </Link>
                    </div>
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Attendance Distribution Donut */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Attendance Distribution</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-between gap-4">
            <div className="relative h-44 w-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      attendanceDist.some((d) => d.count > 0)
                        ? attendanceDist
                        : [{ name: 'No Data', value: 100, color: '#334155' }]
                    }
                    dataKey="value"
                    innerRadius={52}
                    outerRadius={74}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {(attendanceDist.some((d) => d.count > 0)
                      ? attendanceDist.map((d, i) => ({
                          ...d,
                          color:
                            i === 0 ? accentColor : i === 1 ? primaryColor : i === 2 ? '#F59E0B' : '#22C55E',
                        }))
                      : [{ color: '#334155' }]
                    ).map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-bold text-slate-900 dark:text-white">
                  {presentPct}%
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Present</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {attendanceDist.map((item, idx) => {
                const dotColor =
                  idx === 0 ? accentColor : idx === 1 ? primaryColor : idx === 2 ? '#F59E0B' : '#22C55E';
                return (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: dotColor }}
                      />
                      {item.name}
                    </span>
                    <span className="font-semibold text-[var(--theme-text)]">
                      {item.value}%
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Recent Table + Upcoming Events */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>
              {roleKey === ROLES.SUPER_ADMIN
                ? 'Registered Colleges'
                : roleKey === ROLES.STUDENT
                  ? 'Recent Campus Notices'
                  : 'Recent Admissions'}
            </CardTitle>
            <Link
              to={
                roleKey === ROLES.SUPER_ADMIN
                  ? '/colleges'
                  : roleKey === ROLES.STUDENT
                    ? '/notifications'
                    : '/students'
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B5CF6] hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {roleKey === ROLES.SUPER_ADMIN ? (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/8 text-slate-400 text-[11px] uppercase">
                    <th className="px-5 py-3">College</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/[0.06]">
                  {(data?.recentColleges || []).map((c) => (
                    <tr key={c._id}>
                      <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{c.name}</td>
                      <td className="px-4 py-3 text-slate-500">{c.code}</td>
                      <td className="px-4 py-3 text-slate-500">{c.city}</td>
                      <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : roleKey === ROLES.STUDENT ? (
              <div className="divide-y divide-slate-200/50 dark:divide-white/[0.06]">
                {(data?.notices || []).map((n) => (
                  <div key={n._id} className="px-5 py-3.5">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{n.content}</p>
                  </div>
                ))}
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/8 text-slate-400 text-[11px] uppercase">
                    <th className="px-5 py-3">#</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Admission ID</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/[0.06]">
                  {(data?.recentAdmissions || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-6 text-center text-xs text-slate-400">
                        No recent student admissions found.
                      </td>
                    </tr>
                  ) : (
                    (data?.recentAdmissions || []).map((st, idx) => (
                      <tr key={st._id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3 text-slate-400">{idx + 1}</td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                          {st.name}
                        </td>
                        <td className="px-4 py-3 text-slate-500 dark:text-slate-300">
                          {st.departmentId?.name || st.courseId?.name || '-'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {st.admissionNumber}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={st.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Events */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#8B5CF6]" /> Upcoming Events
            </CardTitle>
            <Link
              to="/notifications?tab=events"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B5CF6] hover:underline"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.upcomingEvents || []).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No upcoming campus events.</p>
            ) : (
              data.upcomingEvents.map((ev) => (
                <div
                  key={ev._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 dark:border-white/[0.06] bg-white/40 dark:bg-white/[0.02] p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <EventDateBox dateValue={ev.eventDate} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {ev.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        ({ev.subtitle || ev.category})
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {ev.startTime} – {ev.endTime}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
