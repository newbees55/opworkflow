import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Copy, FileText, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { OP, OPEffectiveStatus } from '@/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { StatusBadge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress';
import { EmptyState, SkeletonBlock } from '@/components/ui/feedback';
import { OPForm } from '@/components/operating-procedures/OPForm';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast } from '@/store/uiStore';
import { useProgressMap } from '@/hooks/useProgress';
import { effectiveStatus } from '@/utils/progress';
import { opPath } from '@/utils/constants';
import { fmtDate } from '@/utils/date';

type SortKey = 'title' | 'updated' | 'progress';
const STATUS_FILTERS: ('All' | OPEffectiveStatus)[] = ['All', 'Not Started', 'In Progress', 'On Hold', 'Completed'];

export default function PlatformDetails() {
  const { projectId, platformId } = useParams();
  const navigate = useNavigate();
  const { projects, platforms, loaded } = useProjectStore();
  const { ops, deleteOP, duplicateOP } = useOpStore();
  const progress = useProgressMap();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<(typeof STATUS_FILTERS)[number]>('All');
  const [sort, setSort] = useState<SortKey>('title');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OP | undefined>();

  const project = projects.find((p) => p.id === projectId);
  const platform = platforms.find((p) => p.id === platformId && p.projectId === projectId);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = ops
      .filter((o) => o.platformId === platformId)
      .map((o) => ({ op: o, prog: progress.get(o.id) }))
      .filter(({ op, prog }) => {
        if (q && !`${op.title} ${op.documentNumber}`.toLowerCase().includes(q)) return false;
        return status === 'All' || (prog && effectiveStatus(op, prog) === status);
      });
    rows.sort((a, b) => {
      if (sort === 'title') return a.op.title.localeCompare(b.op.title);
      if (sort === 'updated') return b.op.updatedAt.localeCompare(a.op.updatedAt);
      return (b.prog?.percent ?? 0) - (a.prog?.percent ?? 0);
    });
    return rows;
  }, [ops, progress, platformId, query, status, sort]);

  if (!loaded) return <SkeletonBlock className="h-64" />;
  if (!project || !platform) return <Navigate to={project ? `/projects/${project.id}` : '/projects'} replace />;

  const total = ops.filter((o) => o.platformId === platform.id).length;

  const onDelete = async (op: OP) => {
    const ok = await confirmAction({
      title: `Delete “${op.title}”?`,
      description: 'This deletes the OP with all its reviews, comments, revisions and activity. This cannot be undone.',
      confirmLabel: 'Delete OP',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteOP(op.id);
      toast.success('OP deleted');
    } catch {
      toast.error('Could not delete OP');
    }
  };

  const onDuplicate = async (op: OP) => {
    try {
      const copy = await duplicateOP(op.id);
      if (copy) toast.success('OP duplicated (document number cleared, workflow reset)');
    } catch {
      toast.error('Could not duplicate OP');
    }
  };

  return (
    <>
      <PageHeader
        title={`${platform.name} (${platform.code})`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <Link to={`/projects/${project.id}`} className="text-primary hover:underline">
              {project.code} – {project.name}
            </Link>
            <span>· {platform.type}</span>
            <StatusBadge status={platform.status} />
          </span>
        }
        actions={
          <Button
            onClick={() => {
              setEditing(undefined);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New OP
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_180px_180px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title or document number" className="pl-9" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Filter by status">
          {STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All statuses' : s}
            </option>
          ))}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort OPs">
          <option value="title">Sort: Title</option>
          <option value="updated">Sort: Last updated</option>
          <option value="progress">Sort: Progress</option>
        </Select>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-8 w-8" />}
          title={total === 0 ? 'No Operating Procedures yet' : 'No OPs match your filters'}
          description={total === 0 ? 'Create an OP to start tracking it through the project workflow.' : undefined}
          action={
            total === 0 ? (
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="h-4 w-4" /> New OP
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {list.map(({ op, prog }) => {
            const eff = prog ? effectiveStatus(op, prog) : 'Not Started';
            return (
              <Card key={op.id} className="p-4 transition-colors hover:border-primary/50">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                  <Link to={opPath(op)} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold">{op.title}</h3>
                      <StatusBadge status={eff} />
                      <StatusBadge status={op.priority} />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {op.documentNumber || 'No document no.'} · Rev {op.currentRevision || '—'} · Updated {fmtDate(op.updatedAt)}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Current: <span className="text-fg">{prog?.current?.milestone.name ?? (prog && prog.total ? 'All complete' : '—')}</span>
                      {prog?.next && <> · Next: {prog.next.milestone.name}</>}
                    </p>
                  </Link>
                  <div className="flex w-full items-center gap-3 lg:w-56">
                    <ProgressBar value={prog?.percent ?? 0} />
                    <span className="w-10 text-right text-xs font-medium">{prog?.percent ?? 0}%</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="secondary" onClick={() => navigate(opPath(op))}>
                      Open
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Edit OP"
                      onClick={() => {
                        setEditing(op);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Duplicate OP" onClick={() => onDuplicate(op)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" aria-label="Delete OP" onClick={() => onDelete(op)}>
                      <Trash2 className="h-4 w-4 text-danger" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <OPForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        project={project}
        platformId={platform.id}
        op={editing}
        onSaved={(o) => !editing && navigate(opPath(o))}
      />
    </>
  );
}
