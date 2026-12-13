import { useCallback, useEffect, useState } from 'react';
import { CreditCard, Plus, Printer, Receipt } from 'lucide-react';
import { ACTIONS, MODULES, PAYMENT_METHODS } from '@edunexus/constants';
import { formatCurrency, formatDate } from '@edunexus/shared';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { CommonFilterBar } from '@/components/common/Filters';
import { FormDialog } from '@/components/common/Dialogs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { Button } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';

export function FeesPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('dues');
  const [structures, setStructures] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentsMeta, setPaymentsMeta] = useState(null);
  const [duesLedger, setDuesLedger] = useState([]);
  const [courses, setCourses] = useState([]);
  const [years, setYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [structureModal, setStructureModal] = useState(false);
  const [payModal, setPayModal] = useState(null);
  const [receiptModal, setReceiptModal] = useState(null);

  const paymentsQuery = useListQuery({
    initialFilters: { status: '', paymentMethod: '' },
    initialSortBy: 'paidAt',
    initialSortOrder: 'desc',
    initialLimit: 20,
  });

  const [newStruct, setNewStruct] = useState({
    name: '',
    courseId: '',
    academicYearId: '',
    semesterNumber: 1,
    dueDate: '2026-12-31',
    tuitionAmount: 65000,
    labAmount: 10000,
  });

  const [payForm, setPayForm] = useState({
    amountPaid: '',
    concessionAmount: 0,
    scholarshipName: '',
    paymentMethod: 'upi',
    transactionRef: '',
  });

  const loadFees = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, payRes, cRes, yRes] = await Promise.all([
        apiClient.get('/fees/structures'),
        apiClient.get('/fees/payments', { params: paymentsQuery.queryParams }),
        apiClient.get('/academics/courses', { params: { limit: 100 } }).catch(() => ({ data: { data: [] } })),
        apiClient.get('/academics/years').catch(() => ({ data: { data: [] } })),
      ]);
      setStructures(stRes.data.data || []);
      setPayments(payRes.data.data?.payments || []);
      setPaymentsMeta(payRes.data.meta || null);
      setDuesLedger(payRes.data.data?.duesLedger || []);
      setCourses(cRes.data.data || []);
      setYears(yRes.data.data || []);
    } catch (err) {
      toast.error('Failed to load fees', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [paymentsQuery.queryParams]);

  useEffect(() => {
    loadFees();
  }, [loadFees]);

  const handleCreateStructure = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/fees/structures', {
        name: newStruct.name,
        courseId: newStruct.courseId,
        academicYearId: newStruct.academicYearId,
        semesterNumber: Number(newStruct.semesterNumber),
        dueDate: newStruct.dueDate,
        components: [
          { title: 'Tuition Fee', amount: Number(newStruct.tuitionAmount) },
          { title: 'Lab & Campus Fee', amount: Number(newStruct.labAmount) },
        ],
      });
      toast.success('Fee Structure Created', newStruct.name);
      setStructureModal(false);
      loadFees();
    } catch (err) {
      toast.error('Create Failed', getErrorMessage(err));
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/fees/payments', {
        studentId: payModal.studentId,
        feeStructureId: payModal.feeStructureId,
        amountPaid: Number(payForm.amountPaid),
        concessionAmount: Number(payForm.concessionAmount || 0),
        scholarshipName: payForm.scholarshipName,
        paymentMethod: payForm.paymentMethod,
        transactionRef: payForm.transactionRef,
      });
      toast.success('Payment Recorded', res.data.message);
      setPayModal(null);
      loadFees();
    } catch (err) {
      toast.error('Payment Failed', getErrorMessage(err));
    }
  };

  const duesCols = [
    { key: 'studentName', label: 'Student', render: (r) => <div><p className="font-semibold">{r.studentName}</p><p className="text-xs font-mono text-slate-400">{r.admissionNumber}</p></div> },
    { key: 'feeName', label: 'Fee Plan', render: (r) => <div><p className="text-xs font-medium">{r.feeName}</p><p className="text-[11px] text-slate-400">Due {formatDate(r.dueDate)}</p></div> },
    { key: 'totalAmount', label: 'Total', render: (r) => formatCurrency(r.totalAmount) },
    { key: 'paidAmount', label: 'Settled', render: (r) => <span className="text-emerald-400">{formatCurrency(r.paidAmount)}</span> },
    { key: 'pendingAmount', label: 'Pending Due', render: (r) => <span className="font-bold text-amber-400">{formatCurrency(r.pendingAmount)}</span> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'action',
      label: 'Action',
      render: (r) =>
        r.pendingAmount > 0 && (
          <PermissionGuard module={MODULES.PAYMENTS} action={ACTIONS.CREATE}>
            <Button
              size="xs"
              onClick={() => {
                setPayModal(r);
                setPayForm({
                  amountPaid: r.pendingAmount,
                  concessionAmount: 0,
                  scholarshipName: '',
                  paymentMethod: 'upi',
                  transactionRef: '',
                });
              }}
            >
              Pay / Collect
            </Button>
          </PermissionGuard>
        ),
    },
  ];

  const paymentCols = [
    { key: 'receiptNumber', label: 'Receipt No', sortable: true, render: (r) => <span className="font-mono font-semibold text-[#8B5CF6]">{r.receiptNumber}</span> },
    { key: 'student', label: 'Student', render: (r) => `${r.studentId?.name || '-'} (${r.studentId?.admissionNumber || ''})` },
    { key: 'amountPaid', label: 'Paid', sortable: true, render: (r) => formatCurrency(r.amountPaid) },
    { key: 'concessionAmount', label: 'Scholarship / Concession', render: (r) => formatCurrency(r.concessionAmount) },
    { key: 'paymentMethod', label: 'Method', render: (r) => <span className="uppercase text-xs">{r.paymentMethod}</span> },
    { key: 'paidAt', label: 'Date', sortable: true, render: (r) => formatDate(r.paidAt) },
    {
      key: 'receipt',
      label: 'Receipt',
      render: (r) => (
        <Button size="xs" variant="outline" onClick={() => setReceiptModal(r)}>
          <Receipt className="h-3.5 w-3.5" /> Receipt
        </Button>
      ),
    },
  ];

  const structureCols = [
    { key: 'name', label: 'Fee Structure', render: (r) => <span className="font-semibold">{r.name}</span> },
    { key: 'course', label: 'Course', render: (r) => r.courseId?.name || '-' },
    { key: 'semesterNumber', label: 'Semester', render: (r) => `Sem ${r.semesterNumber}` },
    { key: 'totalAmount', label: 'Total Fee', render: (r) => formatCurrency(r.totalAmount) },
    { key: 'dueDate', label: 'Due Date', render: (r) => formatDate(r.dueDate) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fees & Payments"
        description="Configure course & semester fee structures, apply scholarships/concessions, collect payments, and issue receipts."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Fees' }]}
        actions={
          <PermissionGuard module={MODULES.FEES} action={ACTIONS.CREATE}>
            <Button onClick={() => setStructureModal(true)}>
              <Plus className="h-4 w-4" /> New Fee Structure
            </Button>
          </PermissionGuard>
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'dues', label: 'Pending Dues & Ledger', icon: CreditCard, count: duesLedger.length },
          { value: 'payments', label: 'Payment History & Receipts', icon: Receipt, count: payments.length },
          { value: 'structures', label: 'Fee Structures', icon: CreditCard, count: structures.length },
        ]}
      />

      {activeTab === 'dues' && <DataTable columns={duesCols} data={duesLedger} loading={loading} />}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <CommonFilterBar
            query={paymentsQuery}
            searchPlaceholder="Search by receipt #, transaction ref, student name, or admission ID..."
            dateLabel="Payment Date"
            totalCount={paymentsMeta?.total}
            itemLabel="receipts"
            sortOptions={[
              { value: 'paidAt', label: 'Payment Date' },
              { value: 'amountPaid', label: 'Amount Paid' },
              { value: 'receiptNumber', label: 'Receipt No' },
              { value: 'status', label: 'Status' },
            ]}
            filters={[
              {
                key: 'status',
                label: 'Statuses',
                colSpan: 'lg:col-span-3',
                options: [
                  { value: 'paid', label: 'Paid' },
                  { value: 'partial', label: 'Partial' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'overdue', label: 'Overdue' },
                ],
              },
              {
                key: 'paymentMethod',
                label: 'Methods',
                colSpan: 'lg:col-span-3',
                options: Object.values(PAYMENT_METHODS).map((m) => ({
                  value: m,
                  label: m.replace('_', ' ').toUpperCase(),
                })),
              },
            ]}
          />
          <DataTable
            columns={paymentCols}
            data={payments}
            loading={loading}
            meta={paymentsMeta}
            onPageChange={paymentsQuery.setPage}
            sortBy={paymentsQuery.sortBy}
            sortOrder={paymentsQuery.sortOrder}
            onSort={paymentsQuery.onTableSort}
            emptyTitle="No payment receipts matched"
            emptyDescription="Adjust your search, payment method, status, or date range."
            emptyActionLabel={paymentsQuery.hasActiveFilters ? 'Reset Filters' : undefined}
            onEmptyAction={paymentsQuery.hasActiveFilters ? paymentsQuery.resetAll : undefined}
          />
        </div>
      )}
      {activeTab === 'structures' && <DataTable columns={structureCols} data={structures} loading={loading} />}

      {/* New Fee Structure Modal */}
      <FormDialog open={structureModal} onClose={() => setStructureModal(false)} title="Configure Fee Structure">
        <form onSubmit={handleCreateStructure} className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <Label required>Title</Label>
            <Input required value={newStruct.name} onChange={(e) => setNewStruct({ ...newStruct, name: e.target.value })} placeholder="B.Tech Sem 4 Fees" />
          </div>
          <div>
            <Label required>Course</Label>
            <Select required value={newStruct.courseId} onChange={(e) => setNewStruct({ ...newStruct, courseId: e.target.value })}>
              <option value="">Select Course</option>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </Select>
          </div>
          <div>
            <Label required>Academic Year</Label>
            <Select required value={newStruct.academicYearId} onChange={(e) => setNewStruct({ ...newStruct, academicYearId: e.target.value })}>
              <option value="">Select Year</option>
              {years.map((y) => <option key={y._id} value={y._id}>{y.name}</option>)}
            </Select>
          </div>
          <div><Label required>Semester #</Label><Input type="number" value={newStruct.semesterNumber} onChange={(e) => setNewStruct({ ...newStruct, semesterNumber: e.target.value })} /></div>
          <div><Label required>Due Date</Label><Input type="date" value={newStruct.dueDate} onChange={(e) => setNewStruct({ ...newStruct, dueDate: e.target.value })} /></div>
          <div><Label required>Tuition Fee</Label><Input type="number" value={newStruct.tuitionAmount} onChange={(e) => setNewStruct({ ...newStruct, tuitionAmount: e.target.value })} /></div>
          <div><Label required>Lab & Library Fee</Label><Input type="number" value={newStruct.labAmount} onChange={(e) => setNewStruct({ ...newStruct, labAmount: e.target.value })} /></div>
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setStructureModal(false)}>Cancel</Button>
            <Button type="submit">Save Structure</Button>
          </div>
        </form>
      </FormDialog>

      {/* Payment Collection Modal */}
      <FormDialog open={Boolean(payModal)} onClose={() => setPayModal(null)} title={`Record Payment — ${payModal?.studentName || ''}`}>
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label required>Amount Paying</Label><Input type="number" required value={payForm.amountPaid} onChange={(e) => setPayForm({ ...payForm, amountPaid: e.target.value })} /></div>
            <div><Label>Scholarship / Concession</Label><Input type="number" value={payForm.concessionAmount} onChange={(e) => setPayForm({ ...payForm, concessionAmount: e.target.value })} /></div>
            <div><Label>Scholarship Name</Label><Input value={payForm.scholarshipName} onChange={(e) => setPayForm({ ...payForm, scholarshipName: e.target.value })} placeholder="Optional" /></div>
            <div>
              <Label required>Payment Method</Label>
              <Select value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}>
                {Object.values(PAYMENT_METHODS).map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
              </Select>
            </div>
          </div>
          <div><Label>Transaction Reference</Label><Input value={payForm.transactionRef} onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })} placeholder="UPI / Bank Ref ID" /></div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPayModal(null)}>Cancel</Button>
            <Button type="submit">Confirm Payment</Button>
          </div>
        </form>
      </FormDialog>

      {/* Receipt Preview */}
      <FormDialog open={Boolean(receiptModal)} onClose={() => setReceiptModal(null)} title="Official Fee Receipt" maxWidth="max-w-md">
        {receiptModal && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-white/10 p-4 space-y-2">
              <div className="flex justify-between font-bold text-sm">
                <span>EduNexus ERP</span>
                <span className="font-mono text-[#8B5CF6]">{receiptModal.receiptNumber}</span>
              </div>
              <p className="text-slate-400">Date: {formatDate(receiptModal.paidAt)}</p>
              <hr className="border-white/10" />
              <div className="flex justify-between"><span>Student</span><span className="font-semibold">{receiptModal.studentId?.name}</span></div>
              <div className="flex justify-between"><span>Admission ID</span><span className="font-mono">{receiptModal.studentId?.admissionNumber}</span></div>
              <div className="flex justify-between"><span>Amount Paid</span><span className="font-bold text-emerald-400">{formatCurrency(receiptModal.amountPaid)}</span></div>
              <div className="flex justify-between"><span>Concession</span><span>{formatCurrency(receiptModal.concessionAmount)}</span></div>
              <div className="flex justify-between"><span>Payment Mode</span><span className="uppercase">{receiptModal.paymentMethod}</span></div>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print Receipt</Button>
            </div>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
