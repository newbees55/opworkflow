import { cn } from '@/utils/cn';

export type Tone = 'neutral' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'bg-elevated text-muted border-line',
  primary: 'bg-primary/15 text-primary border-primary/30',
  secondary: 'bg-secondary/15 text-secondary border-secondary/30',
  success: 'bg-success/15 text-success border-success/30',
  warning: 'bg-warning/15 text-warning border-warning/30',
  danger: 'bg-danger/15 text-danger border-danger/30',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_TONES: Record<string, Tone> = {
  Planning: 'neutral',
  Active: 'primary',
  'On Hold': 'warning',
  Completed: 'success',
  Archived: 'neutral',
  'Not Started': 'neutral',
  'In Progress': 'primary',
  'In Preparation': 'secondary',
  Submitted: 'primary',
  'Under Review': 'primary',
  'Comments Received': 'warning',
  'Revision in Progress': 'warning',
  Resubmitted: 'secondary',
  Accepted: 'success',
  Low: 'neutral',
  Medium: 'primary',
  High: 'warning',
  Urgent: 'danger',
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONES[status] ?? 'neutral'}>{status}</Badge>;
}
