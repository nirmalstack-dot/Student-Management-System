import { useEffect, useState } from 'react';
import { Briefcase, Bus, FileBadge, Home, Library, Plus } from 'lucide-react';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { formatCurrency, formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';

export function LibraryPage() {
  const toast = useToast();
  const [data, setData] = useState({ books: [], issues: [] });
  const [modal, setModal] = useState(false);
  const [bookForm, setBookForm] = useState({ isbn: '', title: '', author: '', totalCopies: 5 });

  const load = () =>
    apiClient.get('/campus/library').then((r) => setData(r.data.data)).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const addBook = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/campus/library/books', bookForm);
      toast.success('Book Added', bookForm.title);
      setModal(false);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Management"
        description="Central book catalog, ISBN inventory, and issue/return ledger."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Library' }]}
        actions={
          <PermissionGuard module={MODULES.LIBRARY} action={ACTIONS.CREATE}>
            <Button onClick={() => setModal(true)}><Plus className="h-4 w-4" /> Add Book</Button>
          </PermissionGuard>
        }
      />
      <DataTable
        data={data.books}
        columns={[
          { key: 'isbn', label: 'ISBN', render: (r) => <span className="font-mono text-xs">{r.isbn}</span> },
          { key: 'title', label: 'Title', render: (r) => <span className="font-semibold flex items-center gap-2"><Library className="h-4 w-4 text-[#8B5CF6]" />{r.title}</span> },
          { key: 'author', label: 'Author' },
          { key: 'availableCopies', label: 'Available', render: (r) => `${r.availableCopies} / ${r.totalCopies}` },
          { key: 'shelfLocation', label: 'Shelf' },
        ]}
      />
      <FormDialog open={modal} onClose={() => setModal(false)} title="Add Library Book">
        <form onSubmit={addBook} className="space-y-3">
          <div><Label required>ISBN</Label><Input required value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} /></div>
          <div><Label required>Title</Label><Input required value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} /></div>
          <div><Label required>Author</Label><Input required value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} /></div>
          <div><Label required>Copies</Label><Input type="number" required value={bookForm.totalCopies} onChange={(e) => setBookForm({ ...bookForm, totalCopies: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Save Book</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}

export function HostelPage() {
  const toast = useToast();
  const [rooms, setRooms] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ hostelName: '', roomNumber: '', capacity: 2, monthlyFee: 6500 });

  const load = () => apiClient.get('/campus/hostel').then((r) => setRooms(r.data.data || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const addRoom = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/campus/hostel', form);
      toast.success('Hostel Room Added', form.roomNumber);
      setModal(false);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel Management"
        description="Campus residential blocks, room capacities, and student room allocations."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Hostel' }]}
        actions={
          <PermissionGuard module={MODULES.HOSTEL} action={ACTIONS.CREATE}>
            <Button onClick={() => setModal(true)}><Plus className="h-4 w-4" /> Add Room</Button>
          </PermissionGuard>
        }
      />
      <DataTable
        data={rooms}
        columns={[
          { key: 'hostelName', label: 'Hostel', render: (r) => <span className="font-semibold flex items-center gap-2"><Home className="h-4 w-4 text-[#8B5CF6]" />{r.hostelName}</span> },
          { key: 'roomNumber', label: 'Room' },
          { key: 'occupancy', label: 'Occupancy', render: (r) => `${r.occupantIds?.length || 0} / ${r.capacity}` },
          { key: 'monthlyFee', label: 'Monthly Fee', render: (r) => formatCurrency(r.monthlyFee) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
      <FormDialog open={modal} onClose={() => setModal(false)} title="Add Hostel Room">
        <form onSubmit={addRoom} className="space-y-3">
          <div><Label required>Hostel Name</Label><Input required value={form.hostelName} onChange={(e) => setForm({ ...form, hostelName: e.target.value })} /></div>
          <div><Label required>Room Number</Label><Input required value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} /></div>
          <div><Label required>Capacity</Label><Input type="number" required value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
          <div><Label required>Monthly Fee</Label><Input type="number" required value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Add Room</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}

export function TransportPage() {
  const [routes, setRoutes] = useState([]);
  useEffect(() => {
    apiClient.get('/campus/transport').then((r) => setRoutes(r.data.data || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transport Management"
        description="Campus bus fleet routes, driver contacts, stops, and student passes."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Transport' }]}
      />
      <DataTable
        data={routes}
        columns={[
          { key: 'routeCode', label: 'Code', render: (r) => <span className="font-mono font-semibold">{r.routeCode}</span> },
          { key: 'routeName', label: 'Route', render: (r) => <span className="flex items-center gap-2"><Bus className="h-4 w-4 text-[#8B5CF6]" />{r.routeName}</span> },
          { key: 'vehicleNumber', label: 'Vehicle' },
          { key: 'driverName', label: 'Driver', render: (r) => `${r.driverName} (${r.driverPhone})` },
          { key: 'monthlyFee', label: 'Fee', render: (r) => formatCurrency(r.monthlyFee) },
        ]}
      />
    </div>
  );
}

export function PlacementPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);
  const [drives, setDrives] = useState([]);

  const load = () => apiClient.get('/campus/placements').then((r) => setDrives(r.data.data || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const apply = async (id) => {
    try {
      await apiClient.post(`/campus/placements/${id}/apply`);
      toast.success('Applied', 'Your application has been sent to the placement cell');
      load();
    } catch (err) {
      toast.error('Apply Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Placement Cell"
        description="Campus recruitment drives, eligibility criteria, and student applications."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Placement' }]}
      />
      <DataTable
        data={drives}
        columns={[
          { key: 'companyName', label: 'Company', render: (r) => <span className="font-semibold flex items-center gap-2"><Briefcase className="h-4 w-4 text-[#8B5CF6]" />{r.companyName}</span> },
          { key: 'roleTitle', label: 'Role' },
          { key: 'packageLpa', label: 'Package', render: (r) => `${r.packageLpa} LPA` },
          { key: 'eligibilityCgpa', label: 'Min CGPA' },
          { key: 'driveDate', label: 'Drive Date', render: (r) => formatDate(r.driveDate) },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            key: 'action',
            label: 'Action',
            render: (r) =>
              isStudent ? (
                <Button size="xs" onClick={() => apply(r._id)}>Apply</Button>
              ) : (
                <span className="text-xs text-slate-400">{r.applicantStudentIds?.length || 0} applicants</span>
              ),
          },
        ]}
      />
    </div>
  );
}

export function CertificatesPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);
  const [certs, setCerts] = useState([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ certificateType: 'bonafide', purpose: '' });

  const load = () => apiClient.get('/campus/certificates').then((r) => setCerts(r.data.data || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const requestCert = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/campus/certificates', form);
      toast.success('Requested', 'Certificate request submitted');
      setModal(false);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const issueCert = async (id) => {
    try {
      await apiClient.patch(`/campus/certificates/${id}/issue`, { status: 'issued' });
      toast.success('Certificate Issued', 'Official certificate number generated');
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Certificate Generation"
        description="Request and issue official Bonafide, Transfer, Character, and Provisional certificates."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Certificates' }]}
        actions={
          isStudent && (
            <Button onClick={() => setModal(true)}>
              <Plus className="h-4 w-4" /> Request Certificate
            </Button>
          )
        }
      />
      <DataTable
        data={certs}
        columns={[
          { key: 'student', label: 'Student', render: (r) => `${r.studentId?.name || '-'} (${r.studentId?.admissionNumber || ''})` },
          { key: 'certificateType', label: 'Type', render: (r) => <span className="capitalize font-semibold flex items-center gap-2"><FileBadge className="h-4 w-4 text-[#8B5CF6]" />{r.certificateType.replace('_', ' ')}</span> },
          { key: 'purpose', label: 'Purpose' },
          { key: 'certificateNumber', label: 'Certificate No', render: (r) => r.certificateNumber || '-' },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            key: 'action',
            label: 'Action',
            render: (r) =>
              !isStudent && r.status === 'pending' && (
                <PermissionGuard module={MODULES.CERTIFICATES} action={ACTIONS.APPROVE}>
                  <Button size="xs" variant="success" onClick={() => issueCert(r._id)}>Issue Certificate</Button>
                </PermissionGuard>
              ),
          },
        ]}
      />
      <FormDialog open={modal} onClose={() => setModal(false)} title="Request Official Certificate">
        <form onSubmit={requestCert} className="space-y-3">
          <div>
            <Label>Certificate Type</Label>
            <Select value={form.certificateType} onChange={(e) => setForm({ ...form, certificateType: e.target.value })}>
              <option value="bonafide">Bonafide Certificate</option>
              <option value="transfer">Transfer Certificate</option>
              <option value="character">Character Certificate</option>
              <option value="fee_clearance">Fee Clearance</option>
            </Select>
          </div>
          <div><Label required>Purpose</Label><Input required value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Submit Request</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}
