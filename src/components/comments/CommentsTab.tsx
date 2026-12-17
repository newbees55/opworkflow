import { useMemo, useState } from 'react';
import { MessageSquare, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { COMMENT_STATUSES, type CommentStatus, type OP, type Project, type ReviewComment } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/form';
import { EmptyState } from '@/components/ui/feedback';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast } from '@/store/uiStore';
import { fmtDate, isOverdue } from '@/utils/date';
import { CommentForm } from './CommentForm';

type Filter = 'All' | 'Open items' | CommentStatus;

const COMMENT_TONE: Record<CommentStatus, 'danger' | 'warning' | 'primary' | 'secondary' | 'success'> = {
  Open: 'danger',
  'In Progress': 'warning',
  Responded: 'primary',
  'Pending Verification': 'secondary',
  Closed: 'success',
};

export function CommentsTab({ op, project }: { op: OP; project: Project }) {
  const allComments = useOpStore((s) => s.comments);
  const allReviews = useOpStore((s) => s.reviews);
  const updateComment = useOpStore((s) => s.updateComment);
  const deleteComment = useOpStore((s) => s.deleteComment);
  const [filter, setFilter] = useState<Filter>('Open items');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ReviewComment | undefined>();

  const mine = useMemo(() => allComments.filter((c) => c.opId === op.id), [allComments, op.id]);
  const reviews = useMemo(() => allReviews.filter((r) => r.opId === op.id), [allReviews, op.id]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mine
      .filter((c) => {
        if (filter === 'Open items' ? c.status === 'Closed' : filter !== 'All' && c.status !== filter) return false;
        return !q || `${c.reference} ${c.description} ${c.response} ${c.reviewer}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.reference.localeCompare(b.reference, undefined, { numeric: true }));
  }, [mine, filter, query]);

  const stageLabel = (c: ReviewComment): string => {
    const m = project.workflow.find((x) => x.id === c.milestoneId);
    const r = reviews.find((x) => x.id === c.reviewCycleId);
    if (!m) return 'Not linked';
    return r ? `${m.name} · ${r.name}` : m.name;
  };

  const onDelete = async (c: ReviewComment) => {
    const ok = await confirmAction({
      title: `Delete comment ${c.reference}?`,
      description: 'This removes the comment permanently.',
      confirmLabel: 'Delete comment',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteComment(c.id);
      toast.success('Comment deleted');
    } catch {
      toast.error('Could not delete comment');
    }
  };

  const openCount = mine.filter((c) => c.status !== 'Closed').length;
  const overdueCount = mine.filter((c) => c.status !== 'Closed' && isOverdue(c.dueDate)).length;

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle>Review cycles</CardTitle>
        </CardHeader>
        <CardContent>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted">This OP has no review cycles.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {project.workflow.flatMap((m) =>
                reviews
                  .filter((r) => r.milestoneId === m.id)
                  .sort((a, b) => a.order - b.order)
                  .map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2 text-xs">
                      <span className="min-w-0 truncate">
                        <span className="text-muted">{m.name} · </span>
                        {r.name}
                      </span>
                      <StatusBadge status={r.status} />
                    </div>
                  )),
              )}
            </div>
          )}
          <p className="mt-3 text-[11px] text-muted">Edit review statuses and dates in the Workflow tab.</p>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search comments" className="pl-9" />
        </div>
        <Select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className="sm:w-52" aria-label="Filter comments">
          <option value="Open items">Open items ({openCount})</option>
          <option value="All">All comments ({mine.length})</option>
          {COMMENT_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Button
          onClick={() => {
            setEditing(undefined);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Add comment
        </Button>
      </div>
      {overdueCount > 0 && <p className="text-xs text-danger">{overdueCount} comment(s) overdue.</p>}

      {list.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-8 w-8" />}
          title={mine.length === 0 ? 'No comments recorded' : 'No comments match your filters'}
          description={mine.length === 0 ? 'Record reviewer comments here, link them to a review cycle and track them to closure.' : undefined}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {list.map((c) => {
            const overdue = c.status !== 'Closed' && isOverdue(c.dueDate);
            return (
              <Card key={c.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">{c.reference}</span>
                  <Badge tone={COMMENT_TONE[c.status]}>{c.status}</Badge>
                  {overdue && <Badge tone="danger">Overdue</Badge>}
                  <span className="text-xs text-muted">{stageLabel(c)}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm">{c.description}</p>
                {c.response && (
                  <p className="mt-2 whitespace-pre-wrap rounded-lg bg-elevated/60 p-2 text-xs">
                    <span className="font-medium text-muted">Response: </span>
                    {c.response}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span>Reviewer: {c.reviewer || '—'}</span>
                  <span>Responsible: {c.responsiblePerson || '—'}</span>
                  <span className={overdue ? 'text-danger' : ''}>Due: {fmtDate(c.dueDate)}</span>
                  {c.remarks && <span>Remarks: {c.remarks}</span>}
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
                  <Select
                    value={c.status}
                    onChange={(e) =>
                      updateComment(c.id, { status: e.target.value as CommentStatus }).catch(() => toast.error('Could not update status'))
                    }
                    className="h-8 w-48 text-xs"
                    aria-label={`Status of ${c.reference}`}
                  >
                    {COMMENT_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </Select>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="ml-auto"
                    aria-label="Edit comment"
                    onClick={() => {
                      setEditing(c);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Delete comment" onClick={() => onDelete(c)}>
                    <Trash2 className="h-4 w-4 text-danger" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CommentForm open={formOpen} onClose={() => setFormOpen(false)} op={op} project={project} comment={editing} />
    </div>
  );
}
