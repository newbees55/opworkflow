import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Check, Circle, Pencil, Plus, Trash2 } from 'lucide-react';
import { REVIEW_STATUSES, type ReviewCycle, type ReviewStatus } from '@/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { CommentsTab } from '@/components/comments/CommentsTab';
import { RevisionsTab } from '@/components/comments/RevisionsTab';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/form';
import { ProgressBar } from '@/components/ui/progress';
import { EmptyState, SkeletonBlock } from '@/components/ui/feedback';
import { OPForm } from '@/components/operating-procedures/OPForm';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast } from '@/store/uiStore';
import { useProgressMap } from '@/hooks/useProgress';
import { effectiveStatus } from '@/utils/progress';
import { cn } from '@/utils/cn';
import { fmtDate, fmtDateTime, isOverdue } from '@/utils/date';

const TABS = ['Overview', 'Workflow', 'Reviews & Comments', 'Revision History', 'Activity Log'] as const;
type Tab = (typeof TABS)[number];

export default function OPDetails() {
  const { projectId, platformId, opId } = useParams();
  const { projects, platforms, loaded } = useProjectStore();
  const { ops, comments, activity, loaded: opsLoaded } = useOpStore();
  const progressMap = useProgressMap();
  const [tab, setTab] = useState<Tab>('Overview');
  const [editOpen, setEditOpen] = useState(false);

  if (!loaded || !opsLoaded) return <SkeletonBlock className="h-64" />;
  const op = ops.find((o) => o.id === opId);
  const project = projects.find((p) => p.id === projectId);
  const platform = platforms.find((p) => p.id === platformId);
  const progress = op ? progressMap.get(op.id) : undefined;
  if (!op || !project || !platform || !progress) return <Navigate to={project ? `/projects/${project.id}` : '/projects'} replace />;

  const status = effectiveStatus(op, progress);

  return (
    <>
      <PageHeader
        title={op.title}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Link to={`/projects/${project.id}`} className="text-primary hover:underline">
              {project.code}
            </Link>
            <span>/</span>
            <Link to={`/projects/${project.id}/platforms/${platform.id}`} className="text-primary hover:underline">
              {platform.name}
            </Link>
            <StatusBadge status={status} />
            {op.isDemo && <Badge tone="warning">DEMO</Badge>}
          </span>
        }
        actions={
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" /> Edit OP
          </Button>
        }
      />

      <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              'shrink-0 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
              tab === t ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-fg',
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Overview' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>OP information</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
              <Info label="Document number" value={op.documentNumber || '—'} />
              <Info label="Document type" value={op.documentType} />
              <Info label="Project" value={`${project.code} – ${project.name}`} />
              <Info label="Platform" value={`${platform.name} (${platform.code})`} />
              <Info label="Current revision" value={op.currentRevision || '—'} />
              <Info label="Priority" value={op.priority} />
              <Info label="Responsible person" value={op.responsiblePerson || '—'} />
              <Info label="Created / Updated" value={`${fmtDate(op.createdAt)} / ${fmtDate(op.updatedAt)}`} />
              <div className="sm:col-span-2">
                <Info label="Description" value={op.description || '—'} />
              </div>
              {op.remarks && (
                <div className="sm:col-span-2">
                  <Info label="Remarks" value={op.remarks} />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Progress</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-3xl font-semibold">{progress.percent}%</p>
              <ProgressBar value={progress.percent} />
              <p className="text-xs text-muted">
                {progress.completedCount} of {progress.total} milestones completed
              </p>
              <Info label="Current milestone" value={progress.current?.milestone.name ?? 'All milestones complete'} />
              <Info label="Next milestone" value={progress.next?.milestone.name ?? '—'} />
              <Info
                label="Next action"
                value={
                  progress.outstandingReviews.find((r) => r.nextAction)?.nextAction ||
                  (progress.current ? `Progress ${progress.current.milestone.name}` : '—')
                }
              />
            </CardContent>
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Outstanding reviews ({progress.outstandingReviews.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {progress.outstandingReviews.length === 0 ? (
                <p className="text-xs text-muted">No reviews are currently in flight.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {progress.outstandingReviews.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span>{r.name}</span>
                      <span className="flex items-center gap-3 text-xs text-muted">
                        {r.submissionDate && <>Submitted {fmtDate(r.submissionDate)}</>}
                        <StatusBadge status={r.status} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {(() => {
                const upcoming = comments
                  .filter((c) => c.opId === op.id && c.status !== 'Closed' && c.dueDate)
                  .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                  .slice(0, 3);
                return upcoming.length ? (
                  <div className="mt-4 border-t border-line pt-3">
                    <p className="mb-2 text-xs font-medium text-muted">Upcoming comment deadlines</p>
                    {upcoming.map((c) => (
                      <p key={c.id} className="text-xs">
                        {c.reference} – due{' '}
                        <span className={isOverdue(c.dueDate) ? 'text-danger' : ''}>{fmtDate(c.dueDate)}</span>
                      </p>
                    ))}
                  </div>
                ) : null;
              })()}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'Workflow' && <WorkflowTab opId={op.id} />}

      {tab === 'Reviews & Comments' && <CommentsTab op={op} project={project} />}
      {tab === 'Revision History' && <RevisionsTab op={op} project={project} />}

      {tab === 'Activity Log' && (
        <Card>
          <CardContent>
            {activity.filter((a) => a.opId === op.id).length === 0 ? (
              <p className="text-sm text-muted">No activity recorded yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {activity
                  .filter((a) => a.opId === op.id)
                  .map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                      <span>{a.message}</span>
                      <span className="shrink-0 text-xs text-muted">{fmtDateTime(a.createdAt)}</span>
                    </li>
                  ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <OPForm open={editOpen} onClose={() => setEditOpen(false)} project={project} platformId={platform.id} op={op} />
    </>
  );
}

function WorkflowTab({ opId: id }: { opId: string }) {
  const progressMap = useProgressMap();
  const p = progressMap.get(id);
  if (!p || p.milestones.length === 0)
    return <EmptyState title="No workflow configured" description="Edit the project to add milestones." />;
  return (
    <ol className="relative flex flex-col gap-4 border-l border-line pl-6">
      {p.milestones.map((m, i) => {
        const isCurrent = p.current?.milestone.id === m.milestone.id;
        return (
          <li key={m.milestone.id} className="relative">
            <span
              className={cn(
                'absolute -left-[37px] flex h-6 w-6 items-center justify-center rounded-full border-2',
                m.complete
                  ? 'border-success bg-success text-white'
                  : isCurrent
                    ? 'border-primary bg-bg text-primary'
                    : 'border-line bg-bg text-muted',
              )}
            >
              {m.complete ? <Check className="h-3.5 w-3.5" /> : <Circle className="h-2 w-2 fill-current" />}
            </span>
            <Card className={cn(isCurrent && 'border-primary/60')}>
              <CardHeader>
                <div>
                  <CardTitle>
                    {i + 1}. {m.milestone.name}
                  </CardTitle>
                  {m.milestone.description && <p className="mt-0.5 text-xs text-muted">{m.milestone.description}</p>}
                </div>
                <Badge tone={m.complete ? 'success' : isCurrent ? 'primary' : 'neutral'}>
                  {m.complete ? 'Completed' : isCurrent ? 'Current' : 'Upcoming'}
                </Badge>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {m.cycles.map((r) => (
                  <ReviewRow key={r.id} review={r} />
                ))}
                <div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => useOpStore.getState().addReview(id, m.milestone.id, `${m.milestone.name} ${m.cycles.length + 1}`)}
                  >
                    <Plus className="h-3 w-3" /> Add review cycle
                  </Button>
                </div>
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ol>
  );
}
function ReviewRow({ review }: { review: ReviewCycle }) {
  const { updateReview, deleteReview } = useOpStore();
  const [reviewer, setReviewer] = useState(review.reviewer);
  const [nextAction, setNextAction] = useState(review.nextAction);
  const [revision, setRevision] = useState(review.revisionNumber);

  const save = (patch: Partial<ReviewCycle>) =>
    updateReview(review.id, patch).catch(() => toast.error('Could not update review'));

  const onRemove = async () => {
    const ok = await confirmAction({
      title: `Remove review cycle “${review.name}”?`,
      description: 'The cycle and its dates are deleted. Progress will be recalculated.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (ok) await deleteReview(review.id);
  };

  return (
    <div className="grid gap-2 rounded-xl border border-line bg-elevated/40 p-3 sm:grid-cols-6">
      <div className="flex items-center sm:col-span-2">
        <span className="text-sm font-medium">{review.name}</span>
      </div>
      <Select
        value={review.status}
        onChange={(e) => save({ status: e.target.value as ReviewStatus })}
        aria-label={`${review.name} status`}
        className="h-9 sm:col-span-2"
      >
        {REVIEW_STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </Select>
      <Input
        value={revision}
        onChange={(e) => setRevision(e.target.value)}
        onBlur={() => revision !== review.revisionNumber && save({ revisionNumber: revision })}
        placeholder="Rev."
        aria-label="Revision number"
        className="h-9"
      />
      <div className="flex justify-end">
        <Button size="icon" variant="ghost" aria-label="Remove review cycle" onClick={onRemove}>
          <Trash2 className="h-4 w-4 text-danger" />
        </Button>
      </div>
      <label className="flex flex-col gap-1 text-[11px] text-muted sm:col-span-2">
        Submission date
        <Input type="date" value={review.submissionDate} onChange={(e) => save({ submissionDate: e.target.value })} className="h-9" />
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted sm:col-span-2">
        Returned date
        <Input type="date" value={review.returnedDate} onChange={(e) => save({ returnedDate: e.target.value })} className="h-9" />
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted sm:col-span-2">
        Reviewer
        <Input
          value={reviewer}
          onChange={(e) => setReviewer(e.target.value)}
          onBlur={() => reviewer !== review.reviewer && save({ reviewer })}
          className="h-9"
        />
      </label>
      <label className="flex flex-col gap-1 text-[11px] text-muted sm:col-span-6">
        Next action
        <Input
          value={nextAction}
          onChange={(e) => setNextAction(e.target.value)}
          onBlur={() => nextAction !== review.nextAction && save({ nextAction })}
          className="h-9"
        />
      </label>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap text-sm">{value}</p>
    </div>
  );
}
