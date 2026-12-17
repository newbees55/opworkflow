import type {
  OP,
  OPEffectiveStatus,
  ReviewCycle,
  ReviewStatus,
  WorkflowMilestone,
} from '@/types';

const DONE: ReviewStatus[] = ['Accepted', 'Completed'];
const OUTSTANDING: ReviewStatus[] = [
  'In Preparation',
  'Submitted',
  'Under Review',
  'Comments Received',
  'Revision in Progress',
  'Resubmitted',
];

export const isDone = (s: ReviewStatus): boolean => DONE.includes(s);
export const isOutstanding = (s: ReviewStatus): boolean => OUTSTANDING.includes(s);

export interface MilestoneProgress {
  milestone: WorkflowMilestone;
  cycles: ReviewCycle[];
  complete: boolean;
  /** Started = at least one cycle moved beyond Not Started */
  started: boolean;
}

export interface OPProgress {
  percent: number;
  milestones: MilestoneProgress[];
  completedCount: number;
  total: number;
  current: MilestoneProgress | null;
  next: MilestoneProgress | null;
  outstandingReviews: ReviewCycle[];
}

function ruleSatisfied(m: WorkflowMilestone, cycles: ReviewCycle[]): boolean {
  if (cycles.length === 0) return false;
  switch (m.completionRule) {
    case 'all-cycles':
      return cycles.every((c) => isDone(c.status));
    case 'any-cycle':
      return cycles.some((c) => isDone(c.status));
    case 'final-cycle':
    default:
      return isDone(cycles[cycles.length - 1].status);
  }
}

/**
 * Progress = completed milestones / total milestones.
 * Milestones count strictly in sequence: once one is incomplete, later ones are
 * never counted as completed, even if their own reviews are marked Accepted.
 */
export function computeProgress(workflow: WorkflowMilestone[], reviews: ReviewCycle[]): OPProgress {
  let blocked = false;
  const milestones: MilestoneProgress[] = workflow.map((m) => {
    const cycles = reviews.filter((r) => r.milestoneId === m.id).sort((a, b) => a.order - b.order);
    const satisfied = ruleSatisfied(m, cycles);
    const complete = satisfied && !blocked;
    if (!satisfied) blocked = true;
    return {
      milestone: m,
      cycles,
      complete,
      started: cycles.some((c) => c.status !== 'Not Started'),
    };
  });

  const completedCount = milestones.filter((m) => m.complete).length;
  const currentIdx = milestones.findIndex((m) => !m.complete);
  return {
    percent: milestones.length ? Math.round((completedCount / milestones.length) * 100) : 0,
    milestones,
    completedCount,
    total: milestones.length,
    current: currentIdx >= 0 ? milestones[currentIdx] : null,
    next: currentIdx >= 0 && currentIdx + 1 < milestones.length ? milestones[currentIdx + 1] : null,
    outstandingReviews: reviews.filter((r) => isOutstanding(r.status)),
  };
}

export function effectiveStatus(op: OP, progress: OPProgress): OPEffectiveStatus {
  if (op.status === 'On Hold') return 'On Hold';
  if (progress.total > 0 && progress.percent === 100) return 'Completed';
  if (progress.milestones.some((m) => m.started)) return 'In Progress';
  return 'Not Started';
}
