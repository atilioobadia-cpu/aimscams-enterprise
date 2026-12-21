type Props = {
  value: string;
  className?: string;
};

export function statusTone(value: string) {
  const normalized = value.trim().toLowerCase();
  if (['active', 'approved', 'posted', 'completed', 'disbursed', 'paid', 'verified', 'success', 'reconciled'].includes(normalized)) return 'success';
  if (['pending', 'submitted', 'in review', 'new', 'draft', 'pending approval'].includes(normalized)) return 'warning';
  if (['rejected', 'failed', 'overdue', 'delinquent', 'non-performing', 'written off', 'reversed', 'inactive', 'closed', 'defaulted'].includes(normalized)) return 'danger';
  return 'neutral';
}

export function StatusBadge({ value, className }: Props) {
  const text = value?.trim() || '';
  if (!text) return null;
  return <span className={`status-badge is-${statusTone(text)}${className ? ` ${className}` : ''}`}>{text}</span>;
}
