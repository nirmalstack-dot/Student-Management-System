import { useEffect, useState } from 'react';
import { BookOpen, Briefcase, Bus, FileBadge, Home, Library, MapPin, Plus, QrCode, Wrench } from 'lucide-react';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import { formatCurrency, formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { DataTable } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FormDialog } from '@/components/common/Dialogs';
import { PermissionGuard, usePermission } from '@/components/common/PermissionGuard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function LibraryPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('catalog');
  const [data, setData] = useState({ books: [], issues: [], reservations: [], digitalResources: [], analytics: {} });
  const [modal, setModal] = useState(false);
  const [digitalModal, setDigitalModal] = useState(false);
  const [bookForm, setBookForm] = useState({ isbn: '', title: '', author: '', totalCopies: 5 });
  const [digForm, setDigForm] = useState({ title: '', author: '', category: 'E-Book', resourceUrl: '', format: 'PDF' });

  const load = () =>
    apiClient.get('/campus/library').then((r) => setData(r.data.data || {})).catch(() => {});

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

  const reserveBook = async (bookId) => {
    try {
      await apiClient.post('/campus/library/reserve', { bookId });
      toast.success('Reserved', 'Book reservation placed');
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const addDigital = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/campus/library/digital', digForm);
      toast.success('Digital Resource Added', digForm.title);
      setDigitalModal(false);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Management & Digital Hub"
        description="ISBN catalog with QR codes, issue/return & overdue fines, reservations, and e-library resources."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Library' }]}
        actions={
          <PermissionGuard module={MODULES.LIBRARY} action={ACTIONS.CREATE}>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDigitalModal(true)}><Plus className="h-4 w-4" /> Add E-Resource</Button>
              <Button onClick={() => setModal(true)}><Plus className="h-4 w-4" /> Add Book</Button>
            </div>
          </PermissionGuard>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Volumes" value={data.analytics?.totalBooks ?? 0} icon={Library} accent="indigo" />
        <StatCard title="Available Copies" value={data.analytics?.availableCopies ?? 0} icon={BookOpen} accent="emerald" />
        <StatCard title="Active Issues" value={data.analytics?.activeIssues ?? 0} icon={QrCode} accent="purple" />
        <StatCard title="Collected Fines" value={formatCurrency(data.analytics?.totalFines ?? 0)} icon={FileBadge} accent="amber" />
      </div>

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'catalog', label: 'Physical Catalog & QR', icon: Library, count: data.books?.length || 0 },
          { value: 'issues', label: 'Issues & Fines', icon: BookOpen, count: data.issues?.length || 0 },
          { value: 'reservations', label: 'Reservations', icon: QrCode, count: data.reservations?.length || 0 },
          { value: 'digital', label: 'Digital Library', icon: FileBadge, count: data.digitalResources?.length || 0 },
        ]}
      />

      {activeTab === 'catalog' && (
        <DataTable
          data={data.books || []}
          columns={[
            { key: 'isbn', label: 'ISBN / QR', render: (r) => <div className="flex items-center gap-2">{r.qrCodeDataUrl && <img src={r.qrCodeDataUrl} alt={r.isbn} className="h-8 w-8 rounded bg-white p-0.5" />}<span className="font-mono text-xs">{r.isbn}</span></div> },
            { key: 'title', label: 'Title', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'author', label: 'Author' },
            { key: 'availableCopies', label: 'Available', render: (r) => `${r.availableCopies} / ${r.totalCopies}` },
            { key: 'shelfLocation', label: 'Shelf' },
            { key: 'action', label: 'Action', render: (r) => <Button size="xs" variant="outline" onClick={() => reserveBook(r._id)}>Reserve</Button> },
          ]}
        />
      )}

      {activeTab === 'issues' && (
        <DataTable
          data={data.issues || []}
          columns={[
            { key: 'book', label: 'Book', render: (r) => r.bookId?.title || '-' },
            { key: 'borrowerName', label: 'Borrower' },
            { key: 'dueDate', label: 'Due Date', render: (r) => formatDate(r.dueDate) },
            { key: 'fineAmount', label: 'Fine', render: (r) => formatCurrency(r.fineAmount) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}

      {activeTab === 'reservations' && (
        <DataTable
          data={data.reservations || []}
          columns={[
            { key: 'book', label: 'Book', render: (r) => r.bookId?.title || '-' },
            { key: 'userName', label: 'Reserved By' },
            { key: 'createdAt', label: 'Requested', render: (r) => formatDate(r.createdAt) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}

      {activeTab === 'digital' && (
        <DataTable
          data={data.digitalResources || []}
          columns={[
            { key: 'title', label: 'Resource Title', render: (r) => <span className="font-semibold">{r.title}</span> },
            { key: 'author', label: 'Author' },
            { key: 'format', label: 'Format' },
            { key: 'link', label: 'Access', render: (r) => <a href={r.resourceUrl} target="_blank" rel="noreferrer" className="text-[var(--theme-primary)] underline">Open Resource</a> },
          ]}
        />
      )}

      <FormDialog open={modal} onClose={() => setModal(false)} title="Add Library Book">
        <form onSubmit={addBook} className="space-y-3">
          <div><Label required>ISBN</Label><Input required value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} /></div>
          <div><Label required>Title</Label><Input required value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} /></div>
          <div><Label required>Author</Label><Input required value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} /></div>
          <div><Label required>Copies</Label><Input type="number" required value={bookForm.totalCopies} onChange={(e) => setBookForm({ ...bookForm, totalCopies: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Save Book</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={digitalModal} onClose={() => setDigitalModal(false)} title="Add Digital Library Resource">
        <form onSubmit={addDigital} className="space-y-3">
          <div><Label required>Title</Label><Input required value={digForm.title} onChange={(e) => setDigForm({ ...digForm, title: e.target.value })} /></div>
          <div><Label required>URL</Label><Input required value={digForm.resourceUrl} onChange={(e) => setDigForm({ ...digForm, resourceUrl: e.target.value })} placeholder="https://..." /></div>
          <div><Label>Format</Label><Select value={digForm.format} onChange={(e) => setDigForm({ ...digForm, format: e.target.value })}><option value="PDF">PDF</option><option value="EPUB">EPUB</option><option value="Video">Video</option></Select></div>
          <div className="flex justify-end"><Button type="submit">Save E-Resource</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}

export function HostelPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);
  const [activeTab, setActiveTab] = useState('rooms');
  const [data, setData] = useState({ rooms: [], outpasses: [], visitors: [], messMenu: [] });
  const [modal, setModal] = useState(false);
  const [outpassModal, setOutpassModal] = useState(false);
  const [form, setForm] = useState({ hostelName: '', roomNumber: '', capacity: 2, monthlyFee: 6500 });
  const [outpassForm, setOutpassForm] = useState({ reason: '', destination: '', outDate: '', returnDate: '' });

  const load = () => apiClient.get('/campus/hostel').then((r) => setData(r.data.data || {})).catch(() => {});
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

  const requestOutpass = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/campus/hostel/outpass', outpassForm);
      toast.success('Outpass Requested', 'Submitted for warden approval');
      setOutpassModal(false);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const reviewOutpass = async (id, status) => {
    try {
      await apiClient.patch(`/campus/hostel/outpass/${id}`, { status });
      toast.success('Outpass Updated', status);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel, Bed Allocation & Mess"
        description="Manage hostel blocks, room & bed occupancy, student outpasses, visitors, and mess menus."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Hostel' }]}
        actions={
          <div className="flex gap-2">
            {isStudent && <Button onClick={() => setOutpassModal(true)}>Request Outpass</Button>}
            <PermissionGuard module={MODULES.HOSTEL} action={ACTIONS.CREATE}>
              <Button onClick={() => setModal(true)}><Plus className="h-4 w-4" /> Add Room</Button>
            </PermissionGuard>
          </div>
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'rooms', label: 'Rooms & Beds', icon: Home, count: data.rooms?.length || 0 },
          { value: 'outpasses', label: 'Outpasses', icon: FileBadge, count: data.outpasses?.length || 0 },
          { value: 'visitors', label: 'Visitors', icon: Briefcase, count: data.visitors?.length || 0 },
          { value: 'mess', label: 'Mess Menu', icon: BookOpen, count: data.messMenu?.length || 0 },
        ]}
      />

      {activeTab === 'rooms' && (
        <DataTable
          data={data.rooms || []}
          columns={[
            { key: 'hostelName', label: 'Hostel', render: (r) => <span className="font-semibold">{r.hostelName}</span> },
            { key: 'roomNumber', label: 'Room' },
            { key: 'beds', label: 'Beds', render: (r) => (r.beds || []).map((b) => `${b.bedCode}(${b.status[0]})`).join(', ') || `${r.occupantIds?.length || 0}/${r.capacity}` },
            { key: 'monthlyFee', label: 'Fee', render: (r) => formatCurrency(r.monthlyFee) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}

      {activeTab === 'outpasses' && (
        <DataTable
          data={data.outpasses || []}
          columns={[
            { key: 'student', label: 'Student', render: (r) => r.studentId?.name || '-' },
            { key: 'destination', label: 'Destination' },
            { key: 'reason', label: 'Reason' },
            { key: 'outDate', label: 'Out Date', render: (r) => formatDate(r.outDate) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              key: 'action',
              label: 'Action',
              render: (r) =>
                !isStudent && r.status === 'pending' && (
                  <div className="flex gap-1.5">
                    <Button size="xs" variant="success" onClick={() => reviewOutpass(r._id, 'approved')}>Approve</Button>
                    <Button size="xs" variant="danger" onClick={() => reviewOutpass(r._id, 'rejected')}>Reject</Button>
                  </div>
                ),
            },
          ]}
        />
      )}

      {activeTab === 'visitors' && (
        <DataTable
          data={data.visitors || []}
          columns={[
            { key: 'visitorName', label: 'Visitor' },
            { key: 'student', label: 'Visiting Student', render: (r) => r.studentId?.name || '-' },
            { key: 'purpose', label: 'Purpose' },
            { key: 'checkInAt', label: 'Check-in', render: (r) => formatDate(r.checkInAt) },
          ]}
        />
      )}

      {activeTab === 'mess' && (
        <DataTable
          data={data.messMenu || []}
          columns={[
            { key: 'dayOfWeek', label: 'Day' },
            { key: 'breakfast', label: 'Breakfast' },
            { key: 'lunch', label: 'Lunch' },
            { key: 'dinner', label: 'Dinner' },
          ]}
        />
      )}

      <FormDialog open={modal} onClose={() => setModal(false)} title="Add Hostel Room">
        <form onSubmit={addRoom} className="space-y-3">
          <div><Label required>Hostel Name</Label><Input required value={form.hostelName} onChange={(e) => setForm({ ...form, hostelName: e.target.value })} /></div>
          <div><Label required>Room Number</Label><Input required value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} /></div>
          <div><Label required>Capacity</Label><Input type="number" required value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
          <div><Label required>Monthly Fee</Label><Input type="number" required value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Add Room</Button></div>
        </form>
      </FormDialog>

      <FormDialog open={outpassModal} onClose={() => setOutpassModal(false)} title="Request Hostel Outpass">
        <form onSubmit={requestOutpass} className="space-y-3">
          <div><Label required>Destination</Label><Input required value={outpassForm.destination} onChange={(e) => setOutpassForm({ ...outpassForm, destination: e.target.value })} /></div>
          <div><Label required>Reason</Label><Input required value={outpassForm.reason} onChange={(e) => setOutpassForm({ ...outpassForm, reason: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label required>Out Date</Label><Input type="date" required value={outpassForm.outDate} onChange={(e) => setOutpassForm({ ...outpassForm, outDate: e.target.value })} /></div>
            <div><Label required>Return Date</Label><Input type="date" required value={outpassForm.returnDate} onChange={(e) => setOutpassForm({ ...outpassForm, returnDate: e.target.value })} /></div>
          </div>
          <div className="flex justify-end"><Button type="submit">Submit Outpass</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}

export function TransportPage() {
  const toast = useToast();
  const [routes, setRoutes] = useState([]);
  const load = () => apiClient.get('/campus/transport').then((r) => setRoutes(r.data.data || [])).catch(() => {});
  useEffect(() => { load(); }, []);

  const pingGps = async (route) => {
    try {
      await apiClient.patch(`/campus/transport/${route._id}/gps`, {
        latitude: 12.97 + Math.random() * 0.02,
        longitude: 77.59 + Math.random() * 0.02,
        speedKmph: Math.round(28 + Math.random() * 20),
        currentStop: route.stops?.[Math.floor(Math.random() * (route.stops?.length || 1))] || 'Campus Gate',
      });
      toast.success('GPS Pinged', `Updated live location for ${route.routeCode}`);
      load();
    } catch (err) {
      toast.error('GPS Update Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transport Fleet & Live GPS Tracking"
        description="Bus routes, driver directory, student passes, live GPS telemetry, and maintenance logs."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Transport' }]}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {routes.map((r) => (
          <Card key={r._id}>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Bus className="h-4 w-4 text-[var(--theme-primary)]" /> {r.routeCode} — {r.routeName}
                </CardTitle>
                <p className="text-xs text-[var(--theme-text-muted)]">{r.vehicleNumber} · Driver: {r.driverName} ({r.driverPhone})</p>
              </div>
              <StatusBadge status={r.gpsTelemetry?.status || 'active'} />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="rounded-xl border border-[var(--theme-border)] p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-emerald-400" />
                  <div>
                    <p className="font-semibold">Live Stop: {r.gpsTelemetry?.currentStop || 'Campus'}</p>
                    <p className="text-[var(--theme-text-muted)]">
                      {r.gpsTelemetry?.latitude?.toFixed(4)}, {r.gpsTelemetry?.longitude?.toFixed(4)} · {r.gpsTelemetry?.speedKmph || 32} km/h
                    </p>
                  </div>
                </div>
                <PermissionGuard module={MODULES.TRANSPORT} action={ACTIONS.UPDATE}>
                  <Button size="xs" variant="outline" onClick={() => pingGps(r)}>Refresh GPS</Button>
                </PermissionGuard>
              </div>
              <div className="flex justify-between text-[var(--theme-text-muted)]">
                <span>Monthly Fee: {formatCurrency(r.monthlyFee)}</span>
                <span className="inline-flex items-center gap-1"><Wrench className="h-3.5 w-3.5" /> {r.maintenanceLogs?.length || 0} service logs</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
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
  const [verifyCode, setVerifyCode] = useState('');
  const [verifiedCert, setVerifiedCert] = useState(null);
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
      toast.success('Certificate Issued', 'Official certificate & QR generated');
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const downloadPdf = async (cert) => {
    try {
      const res = await apiClient.get(`/campus/certificates/${cert._id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${cert.certificateNumber}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Download Failed', getErrorMessage(err));
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    try {
      const res = await apiClient.get(`/campus/certificates/verify/${verifyCode.trim()}`);
      setVerifiedCert(res.data.data);
      toast.success('Verified', 'Certificate authenticity confirmed');
    } catch (err) {
      setVerifiedCert(null);
      toast.error('Invalid Certificate', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Certificate Management & QR Verification"
        description="Request, approve, and issue Bonafide, Transfer, Conduct, Study, and No-Due PDF certificates with QR verification."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Certificates' }]}
        actions={
          isStudent && (
            <Button onClick={() => setModal(true)}>
              <Plus className="h-4 w-4" /> Request Certificate
            </Button>
          )
        }
      />

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><QrCode className="h-4 w-4 text-[var(--theme-primary)]" /> Verify Certificate Authenticity</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handleVerify} className="flex flex-wrap gap-2">
            <Input value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} placeholder="Enter Certificate No (e.g. CERT-2026-...)" className="max-w-sm" />
            <Button type="submit" size="sm" variant="outline">Verify QR / Number</Button>
          </form>
          {verifiedCert && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              Valid {verifiedCert.certificateType.toUpperCase()} Certificate issued to <strong>{verifiedCert.studentId?.name}</strong> ({verifiedCert.studentId?.admissionNumber})
            </div>
          )}
        </CardContent>
      </Card>

      <DataTable
        data={certs}
        columns={[
          { key: 'student', label: 'Student', render: (r) => `${r.studentId?.name || '-'} (${r.studentId?.admissionNumber || ''})` },
          { key: 'certificateType', label: 'Type', render: (r) => <span className="capitalize font-semibold">{r.certificateType.replace('_', ' ')}</span> },
          { key: 'purpose', label: 'Purpose' },
          { key: 'certificateNumber', label: 'Certificate No', render: (r) => <span className="font-mono text-xs">{r.certificateNumber || '-'}</span> },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          {
            key: 'action',
            label: 'Action',
            render: (r) => (
              <div className="flex gap-1.5">
                {!isStudent && r.status === 'pending' && (
                  <PermissionGuard module={MODULES.CERTIFICATES} action={ACTIONS.APPROVE}>
                    <Button size="xs" variant="success" onClick={() => issueCert(r._id)}>Approve & Issue</Button>
                  </PermissionGuard>
                )}
                {r.status === 'issued' && (
                  <Button size="xs" variant="outline" onClick={() => downloadPdf(r)}>Download PDF</Button>
                )}
              </div>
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
              <option value="conduct">Conduct Certificate</option>
              <option value="study">Study Certificate</option>
              <option value="no_due">No Due Certificate</option>
            </Select>
          </div>
          <div><Label required>Purpose</Label><Input required value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></div>
          <div className="flex justify-end"><Button type="submit">Submit Request</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}
