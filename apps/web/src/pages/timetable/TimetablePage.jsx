import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { timetableSlotSchema } from '@edunexus/validators';
import { ACTIONS, DAYS_OF_WEEK, MODULES } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { LoadingSkeleton } from '@/components/common/LoadingSkeleton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';

export function TimetablePage() {
  const toast = useToast();
  const [slots, setSlots] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [sections, setSections] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const form = useForm({
    resolver: zodResolver(timetableSlotSchema),
    defaultValues: {
      dayOfWeek: 'Monday',
      periodNumber: 1,
      semesterNumber: 3,
      startTime: '09:00',
      endTime: '10:00',
      room: 'CS-101',
    },
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [ttRes, dRes, cRes, secRes, subRes, stRes, yRes] = await Promise.all([
        apiClient.get('/timetable'),
        apiClient.get('/academics/departments', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/sections').catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/subjects').catch(() => ({ data: { data: [] } })),
        apiClient.get('/staff', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/years').catch(() => ({ data: { data: [] } })),
      ]);
      setSlots(ttRes.data.data || []);
      setDepartments(dRes.data.data || []);
      setCourses(cRes.data.data || []);
      setSections(secRes.data.data || []);
      setSubjects(subRes.data.data || []);
      setStaffList(stRes.data.data || []);
      setYears(yRes.data.data || []);
    } catch (err) {
      toast.error('Load Failed', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateSlot = async (values) => {
    try {
      await apiClient.post('/timetable', values);
      toast.success('Slot Scheduled', `${values.dayOfWeek} Period ${values.periodNumber} saved`);
      setDialogOpen(false);
      loadData();
    } catch (err) {
      toast.error('Schedule Conflict / Error', getErrorMessage(err));
    }
  };

  const handleDeleteSlot = async (id) => {
    try {
      await apiClient.delete(`/timetable/${id}`);
      toast.success('Slot Removed', 'Timetable slot deleted');
      loadData();
    } catch (err) {
      toast.error('Delete Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weekly Timetable & Room Allocation"
        description="Conflict-free class scheduling across sections, faculty, and classrooms."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Timetable' }]}
        actions={
          <PermissionGuard module={MODULES.TIMETABLE} action={ACTIONS.CREATE}>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4" /> Schedule Slot
            </Button>
          </PermissionGuard>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {DAYS_OF_WEEK.map((day) => {
            const daySlots = slots.filter((s) => s.dayOfWeek === day);
            return (
              <Card key={day}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <CalendarDays className="h-4 w-4 text-[#8B5CF6]" /> {day}
                  </CardTitle>
                  <span className="text-xs text-slate-400">{daySlots.length} classes</span>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No scheduled classes</p>
                  ) : (
                    daySlots.map((slot) => (
                      <div
                        key={slot._id}
                        className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#8B5CF6]">
                            Period {slot.periodNumber} ({slot.startTime}–{slot.endTime})
                          </span>
                          <PermissionGuard module={MODULES.TIMETABLE} action={ACTIONS.DELETE}>
                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(slot._id)}
                              className="text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </PermissionGuard>
                        </div>
                        <p className="font-semibold text-sm text-slate-900 dark:text-white">
                          {slot.subjectId?.code} — {slot.subjectId?.name}
                        </p>
                        <p className="text-slate-400">
                          {slot.staffId?.name} · Sec {slot.sectionId?.name} · Room {slot.room}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <FormDialog open={dialogOpen} onClose={() => setDialogOpen(false)} title="Schedule Timetable Slot">
        <form onSubmit={form.handleSubmit(handleCreateSlot)} className="grid grid-cols-2 gap-3.5">
          <div>
            <Label required>Academic Year</Label>
            <Select {...form.register('academicYearId')}>
              <option value="">Select Year</option>
              {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Department</Label>
            <Select {...form.register('departmentId')}>
              <option value="">Select Dept</option>
              {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Course</Label>
            <Select {...form.register('courseId')}>
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.code}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Section</Label>
            <Select {...form.register('sectionId')}>
              <option value="">Select Section</option>
              {sections.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Subject</Label>
            <Select {...form.register('subjectId')}>
              <option value="">Select Subject</option>
              {subjects.map((sub) => <option key={sub._id} value={sub._id}>{sub.code} - {sub.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Faculty</Label>
            <Select {...form.register('staffId')}>
              <option value="">Select Staff</option>
              {staffList.map((st) => <option key={st._id} value={st._id}>{st.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Day</Label>
            <Select {...form.register('dayOfWeek')}>
              {DAYS_OF_WEEK.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
          </div>
          <div><Label required>Period #</Label><Input type="number" min={1} max={10} {...form.register('periodNumber')} /></div>
          <div><Label required>Start Time</Label><Input {...form.register('startTime')} /></div>
          <div><Label required>End Time</Label><Input {...form.register('endTime')} /></div>
          <div><Label required>Room</Label><Input {...form.register('room')} /></div>
          <div><Label required>Semester #</Label><Input type="number" {...form.register('semesterNumber')} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit">Check Conflicts & Schedule</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
