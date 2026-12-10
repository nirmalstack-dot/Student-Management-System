import { Badge } from '@/components/ui/Badge';

const STATUS_MAP = {
  active: { variant: 'success', label: 'Active' },
  present: { variant: 'success', label: 'Present' },
  paid: { variant: 'success', label: 'Paid' },
  approved: { variant: 'success', label: 'Approved' },
  published: { variant: 'success', label: 'Published' },
  resolved: { variant: 'success', label: 'Resolved' },
  pass: { variant: 'success', label: 'Pass' },
  promoted: { variant: 'primary', label: 'Promoted' },
  hod_verified: { variant: 'purple', label: 'HOD Verified' },
  hod_approved: { variant: 'purple', label: 'HOD Approved' },
  submitted: { variant: 'info', label: 'Submitted' },
  on_duty: { variant: 'info', label: 'On Duty' },
  upcoming: { variant: 'info', label: 'Upcoming' },
  pending: { variant: 'warning', label: 'Pending' },
  partial: { variant: 'warning', label: 'Partial' },
  late: { variant: 'warning', label: 'Late' },
  leave: { variant: 'warning', label: 'Leave' },
  in_progress: { variant: 'warning', label: 'In Progress' },
  correction_requested: { variant: 'warning', label: 'Correction Requested' },
  draft: { variant: 'default', label: 'Draft' },
  archived: { variant: 'default', label: 'Archived' },
  alumni: { variant: 'purple', label: 'Alumni' },
  absent: { variant: 'danger', label: 'Absent' },
  overdue: { variant: 'danger', label: 'Overdue' },
  rejected: { variant: 'danger', label: 'Rejected' },
  suspended: { variant: 'danger', label: 'Suspended' },
  fail: { variant: 'danger', label: 'Fail' },
  inactive: { variant: 'danger', label: 'Inactive' },
  open: { variant: 'warning', label: 'Open' },
  closed: { variant: 'default', label: 'Closed' },
};

export function StatusBadge({ status, className }) {
  const key = String(status || 'unknown').toLowerCase();
  const config = STATUS_MAP[key] || {
    variant: 'default',
    label: key.replace(/_/g, ' '),
  };

  return (
    <Badge variant={config.variant} className={className}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {config.label}
    </Badge>
  );
}
