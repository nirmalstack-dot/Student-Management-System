import { useEffect, useState } from 'react';
import {
  Award,
  Beaker,
  Box,
  DollarSign,
  FlaskConical,
  GraduationCap,
  HeartHandshake,
  MessageCircle,
  Plus,
  Search,
  Users,
} from 'lucide-react';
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
import { Tabs } from '@/components/ui/Tabs';

export function CampusOperationsPage() {
  const toast = useToast();
  const { hasRole } = usePermission();
  const isStudent = hasRole(ROLES.STUDENT);

  const [activeTab, setActiveTab] = useState('labs');
  const [data, setData] = useState({});
  const [modalOpen, setModalOpen] = useState(false);
  const [formState, setFormState] = useState({});

  const load = () =>
    apiClient.get('/operations/overview').then((r) => setData(r.data.data || {})).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post(`/operations/${activeTab}`, formState);
      toast.success('Saved', `Added new ${activeTab.replace('_', ' ')} record`);
      setModalOpen(false);
      setFormState({});
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  const handleAction = async (category, id, payload = {}) => {
    try {
      const res = await apiClient.patch(`/operations/${category}/${id}`, payload);
      toast.success('Updated', res.data.message);
      load();
    } catch (err) {
      toast.error('Failed', getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Operations Hub"
        description="Manage labs, inventory, gate visitors, alumni, student clubs, feedback, research, scholarships, expenses, and lost & found."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Campus Operations' }]}
        actions={
          activeTab !== 'alumni' && (
            <PermissionGuard module={MODULES.CAMPUS_OPS} action={ACTIONS.CREATE}>
              <Button
                onClick={() => {
                  setFormState({});
                  setModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add Entry
              </Button>
            </PermissionGuard>
          )
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'labs', label: 'Labs', icon: FlaskConical, count: data.labs?.length || 0 },
          { value: 'inventory', label: 'Inventory', icon: Box, count: data.inventory?.length || 0 },
          { value: 'visitors', label: 'Visitors', icon: Users, count: data.visitors?.length || 0 },
          { value: 'clubs', label: 'Clubs', icon: HeartHandshake, count: data.clubs?.length || 0 },
          { value: 'feedback', label: 'Feedback', icon: MessageCircle, count: data.feedback?.length || 0 },
          { value: 'research', label: 'Research', icon: Beaker, count: data.research?.length || 0 },
          { value: 'scholarships', label: 'Scholarships', icon: Award, count: data.scholarships?.length || 0 },
          { value: 'expenses', label: 'Expenses', icon: DollarSign, count: data.expenses?.length || 0 },
          { value: 'lost_found', label: 'Lost & Found', icon: Search, count: data.lostFound?.length || 0 },
          { value: 'alumni', label: 'Alumni', icon: GraduationCap, count: data.alumni?.length || 0 },
        ]}
      />

      {activeTab === 'labs' && (
        <DataTable
          data={data.labs || []}
          columns={[
            { key: 'name', label: 'Laboratory' },
            { key: 'roomNumber', label: 'Room' },
            { key: 'capacity', label: 'Capacity' },
            { key: 'equipmentSummary', label: 'Equipment' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}

      {activeTab === 'inventory' && (
        <DataTable
          data={data.inventory || []}
          columns={[
            { key: 'sku', label: 'SKU' },
            { key: 'itemName', label: 'Item' },
            { key: 'category', label: 'Category' },
            { key: 'quantity', label: 'Qty' },
            { key: 'unitCost', label: 'Unit Cost', render: (r) => formatCurrency(r.unitCost) },
          ]}
        />
      )}

      {activeTab === 'visitors' && (
        <DataTable
          data={data.visitors || []}
          columns={[
            { key: 'badgeNumber', label: 'Badge' },
            { key: 'visitorName', label: 'Visitor' },
            { key: 'hostName', label: 'Host' },
            { key: 'purpose', label: 'Purpose' },
            { key: 'checkInAt', label: 'Check-In', render: (r) => formatDate(r.checkInAt) },
          ]}
        />
      )}

      {activeTab === 'clubs' && (
        <DataTable
          data={data.clubs || []}
          columns={[
            { key: 'name', label: 'Club Name' },
            { key: 'category', label: 'Category' },
            { key: 'coordinatorName', label: 'Coordinator' },
            { key: 'members', label: 'Members', render: (r) => r.memberUserIds?.length || 0 },
            {
              key: 'join',
              label: 'Action',
              render: (r) => <Button size="xs" variant="outline" onClick={() => handleAction('clubs', r._id, { action: 'join' })}>Join Club</Button>,
            },
          ]}
        />
      )}

      {activeTab === 'feedback' && (
        <DataTable
          data={data.feedback || []}
          columns={[
            { key: 'targetType', label: 'Target Type' },
            { key: 'targetName', label: 'Name' },
            { key: 'rating', label: 'Rating', render: (r) => `${r.rating} / 5` },
            { key: 'comments', label: 'Comments' },
          ]}
        />
      )}

      {activeTab === 'research' && (
        <DataTable
          data={data.research || []}
          columns={[
            { key: 'title', label: 'Project Title' },
            { key: 'principalInvestigator', label: 'Lead PI' },
            { key: 'fundingAgency', label: 'Funding Agency' },
            { key: 'grantAmount', label: 'Grant', render: (r) => formatCurrency(r.grantAmount) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      )}

      {activeTab === 'scholarships' && (
        <DataTable
          data={data.scholarships || []}
          columns={[
            { key: 'name', label: 'Scholarship' },
            { key: 'amount', label: 'Grant Amount', render: (r) => formatCurrency(r.amount) },
            { key: 'criteria', label: 'Criteria' },
            { key: 'applicants', label: 'Applicants', render: (r) => r.applicantStudentIds?.length || 0 },
            {
              key: 'action',
              label: 'Action',
              render: (r) =>
                isStudent && (
                  <Button size="xs" onClick={() => handleAction('scholarships', r._id, { action: 'apply' })}>Apply</Button>
                ),
            },
          ]}
        />
      )}

      {activeTab === 'expenses' && (
        <DataTable
          data={data.expenses || []}
          columns={[
            { key: 'title', label: 'Expense' },
            { key: 'category', label: 'Category' },
            { key: 'vendor', label: 'Vendor' },
            { key: 'amount', label: 'Amount', render: (r) => formatCurrency(r.amount) },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              key: 'action',
              label: 'Approve',
              render: (r) =>
                !isStudent && r.status === 'pending' && (
                  <Button size="xs" variant="success" onClick={() => handleAction('expenses', r._id, { status: 'approved' })}>Approve</Button>
                ),
            },
          ]}
        />
      )}

      {activeTab === 'lost_found' && (
        <DataTable
          data={data.lostFound || []}
          columns={[
            { key: 'itemName', label: 'Item' },
            { key: 'reportType', label: 'Type', render: (r) => <StatusBadge status={r.reportType === 'lost' ? 'pending' : 'active'} /> },
            { key: 'location', label: 'Location' },
            { key: 'contactInfo', label: 'Contact' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            {
              key: 'action',
              label: 'Claim',
              render: (r) =>
                r.status === 'open' && (
                  <Button size="xs" variant="outline" onClick={() => handleAction('lost_found', r._id)}>Mark Claimed</Button>
                ),
            },
          ]}
        />
      )}

      {activeTab === 'alumni' && (
        <DataTable
          data={data.alumni || []}
          columns={[
            { key: 'name', label: 'Alumni Name' },
            { key: 'admissionNumber', label: 'Batch / ID' },
            { key: 'department', label: 'Department', render: (r) => r.departmentId?.name || '-' },
            { key: 'graduationYear', label: 'Graduation Year', render: (r) => r.graduationYear || '2026' },
          ]}
        />
      )}

      <FormDialog open={modalOpen} onClose={() => setModalOpen(false)} title={`New ${activeTab.replace('_', ' ')} Record`}>
        <form onSubmit={handleCreate} className="space-y-3">
          {activeTab === 'labs' && (
            <>
              <div><Label required>Lab Name</Label><Input required onChange={(e) => setFormState({ ...formState, name: e.target.value })} /></div>
              <div><Label required>Room Number</Label><Input required onChange={(e) => setFormState({ ...formState, roomNumber: e.target.value })} /></div>
              <div><Label>Equipment Summary</Label><Input onChange={(e) => setFormState({ ...formState, equipmentSummary: e.target.value })} /></div>
            </>
          )}
          {activeTab === 'inventory' && (
            <>
              <div><Label required>Item Name</Label><Input required onChange={(e) => setFormState({ ...formState, itemName: e.target.value })} /></div>
              <div><Label required>SKU</Label><Input required onChange={(e) => setFormState({ ...formState, sku: e.target.value })} /></div>
              <div><Label required>Quantity</Label><Input type="number" required onChange={(e) => setFormState({ ...formState, quantity: Number(e.target.value) })} /></div>
              <div><Label>Unit Cost</Label><Input type="number" onChange={(e) => setFormState({ ...formState, unitCost: Number(e.target.value) })} /></div>
            </>
          )}
          {activeTab === 'visitors' && (
            <>
              <div><Label required>Visitor Name</Label><Input required onChange={(e) => setFormState({ ...formState, visitorName: e.target.value })} /></div>
              <div><Label required>Phone</Label><Input required onChange={(e) => setFormState({ ...formState, phone: e.target.value })} /></div>
              <div><Label required>Host Name</Label><Input required onChange={(e) => setFormState({ ...formState, hostName: e.target.value })} /></div>
              <div><Label required>Purpose</Label><Input required onChange={(e) => setFormState({ ...formState, purpose: e.target.value })} /></div>
            </>
          )}
          {activeTab === 'clubs' && (
            <>
              <div><Label required>Club Name</Label><Input required onChange={(e) => setFormState({ ...formState, name: e.target.value })} /></div>
              <div><Label>Category</Label><Input onChange={(e) => setFormState({ ...formState, category: e.target.value })} /></div>
              <div><Label>Coordinator</Label><Input onChange={(e) => setFormState({ ...formState, coordinatorName: e.target.value })} /></div>
            </>
          )}
          {activeTab === 'feedback' && (
            <>
              <div>
                <Label>Type</Label>
                <Select onChange={(e) => setFormState({ ...formState, targetType: e.target.value })}>
                  <option value="course">Course</option><option value="faculty">Faculty</option><option value="facility">Facility</option>
                </Select>
              </div>
              <div><Label required>Target Name</Label><Input required onChange={(e) => setFormState({ ...formState, targetName: e.target.value })} /></div>
              <div><Label required>Rating (1-5)</Label><Input type="number" min={1} max={5} required onChange={(e) => setFormState({ ...formState, rating: Number(e.target.value) })} /></div>
              <div><Label>Comments</Label><Input onChange={(e) => setFormState({ ...formState, comments: e.target.value })} /></div>
            </>
          )}
          {activeTab === 'research' && (
            <>
              <div><Label required>Title</Label><Input required onChange={(e) => setFormState({ ...formState, title: e.target.value })} /></div>
              <div><Label required>Principal Investigator</Label><Input required onChange={(e) => setFormState({ ...formState, principalInvestigator: e.target.value })} /></div>
              <div><Label>Grant Amount</Label><Input type="number" onChange={(e) => setFormState({ ...formState, grantAmount: Number(e.target.value) })} /></div>
            </>
          )}
          {activeTab === 'scholarships' && (
            <>
              <div><Label required>Scholarship Name</Label><Input required onChange={(e) => setFormState({ ...formState, name: e.target.value })} /></div>
              <div><Label required>Amount</Label><Input type="number" required onChange={(e) => setFormState({ ...formState, amount: Number(e.target.value) })} /></div>
              <div><Label>Criteria</Label><Input onChange={(e) => setFormState({ ...formState, criteria: e.target.value })} /></div>
            </>
          )}
          {activeTab === 'expenses' && (
            <>
              <div><Label required>Expense Title</Label><Input required onChange={(e) => setFormState({ ...formState, title: e.target.value })} /></div>
              <div><Label required>Amount</Label><Input type="number" required onChange={(e) => setFormState({ ...formState, amount: Number(e.target.value) })} /></div>
              <div><Label>Vendor</Label><Input onChange={(e) => setFormState({ ...formState, vendor: e.target.value })} /></div>
            </>
          )}
          {activeTab === 'lost_found' && (
            <>
              <div><Label required>Item Name</Label><Input required onChange={(e) => setFormState({ ...formState, itemName: e.target.value })} /></div>
              <div>
                <Label>Report Type</Label>
                <Select onChange={(e) => setFormState({ ...formState, reportType: e.target.value })} defaultValue="lost">
                  <option value="lost">Lost</option><option value="found">Found</option>
                </Select>
              </div>
              <div><Label required>Location</Label><Input required onChange={(e) => setFormState({ ...formState, location: e.target.value })} /></div>
              <div><Label required>Contact Info</Label><Input required onChange={(e) => setFormState({ ...formState, contactInfo: e.target.value })} /></div>
            </>
          )}
          <div className="flex justify-end"><Button type="submit">Save Entry</Button></div>
        </form>
      </FormDialog>
    </div>
  );
}
