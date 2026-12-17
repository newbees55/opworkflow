import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, ArchiveRestore, FolderKanban, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PROJECT_STATUSES, type Project } from '@/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { StatusBadge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress';
import { EmptyState, SkeletonBlock } from '@/components/ui/feedback';
import { ProjectForm } from '@/components/projects/ProjectForm';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast } from '@/store/uiStore';
import { useProgressMap } from '@/hooks/useProgress';
import { fmtDate } from '@/utils/date';

export function projectStats(projectId: string, ops: { id: string; projectId: string }[], progress: Map<string, { percent: number }>) {
  const mine = ops.filter((o) => o.projectId === projectId);
  const percent = mine.length ? Math.round(mine.reduce((s, o) => s + (progress.get(o.id)?.percent ?? 0), 0) / mine.length) : 0;
  return { opCount: mine.length, percent };
}

export default function Projects() {
  const navigate = useNavigate();
  const { projects, platforms, loaded, setProjectStatus, deleteProject } = useProjectStore();
  const ops = useOpStore((s) => s.ops);
  const progress = useProgressMap();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'All' | 'Open' | Project['status']>('Open');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | undefined>();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (status === 'Open' ? p.status === 'Archived' : status !== 'All' && p.status !== status) return false;
      return !q || `${p.code} ${p.name} ${p.client}`.toLowerCase().includes(q);
    });
  }, [projects, query, status]);

  const onDelete = async (p: Project) => {
    const opCount = ops.filter((o) => o.projectId === p.id).length;
    const ok = await confirmAction({
      title: `Delete ${p.code}?`,
      description: `This permanently deletes the project, its platforms and ${opCount} OP(s) with all reviews, comments and logs. This cannot be undone.`,
      confirmLabel: 'Delete project',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteProject(p.id);
      toast.success('Project deleted');
    } catch {
      toast.error('Could not delete project');
    }
  };

  const onArchive = async (p: Project) => {
    const archiving = p.status !== 'Archived';
    if (archiving) {
      const ok = await confirmAction({
        title: `Archive ${p.code}?`,
        description: 'Archived projects are hidden from the default list and the dashboard. You can restore them any time.',
        confirmLabel: 'Archive',
      });
      if (!ok) return;
    }
    await setProjectStatus(p.id, archiving ? 'Archived' : 'Active');
    toast.success(archiving ? 'Project archived' : 'Project restored');
  };

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle={`${projects.length} project(s)`}
        actions={
          <Button
            onClick={() => {
              setEditing(undefined);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New project
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by code, name or client" className="pl-9" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="sm:w-48" aria-label="Filter by status">
          <option value="Open">All except archived</option>
          <option value="All">All (incl. archived)</option>
          {PROJECT_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </div>

      {!loaded ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <SkeletonBlock key={i} className="h-44" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-8 w-8" />}
          title={projects.length === 0 ? 'No projects yet' : 'No projects match your filters'}
          description={
            projects.length === 0
              ? 'Create your first project, or load demo data from Settings to explore the app.'
              : 'Try a different search or status filter.'
          }
          action={
            projects.length === 0 ? (
              <Button
                onClick={() => {
                  setEditing(undefined);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> New project
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const stats = projectStats(p.id, ops, progress);
            const platformCount = platforms.filter((x) => x.projectId === p.id).length;
            return (
              <Card key={p.id} className="flex flex-col p-5 transition-colors hover:border-primary/50">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/projects/${p.id}`} className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-primary">
                      {p.code} {p.isDemo && <span className="ml-1 rounded bg-warning/15 px-1 text-[10px] text-warning">DEMO</span>}
                    </p>
                    <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold">{p.name}</h3>
                    <p className="mt-1 text-xs text-muted">{p.client || 'No client set'}</p>
                  </Link>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-4 flex gap-4 text-xs text-muted">
                  <span>{platformCount} platform(s)</span>
                  <span>{stats.opCount} OP(s)</span>
                  <span>Due {fmtDate(p.targetDate)}</span>
                </div>
                <p className="mt-2 truncate text-[11px] text-muted">{p.workflow.map((m) => m.name).join(' → ')}</p>
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-muted">Overall completion</span>
                    <span className="font-medium">{stats.percent}%</span>
                  </div>
                  <ProgressBar value={stats.percent} />
                </div>
                <div className="mt-4 flex items-center gap-1 border-t border-line pt-3">
                  <Button size="sm" variant="ghost" onClick={() => navigate(`/projects/${p.id}`)}>
                    Open
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Edit project"
                    onClick={() => {
                      setEditing(p);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label={p.status === 'Archived' ? 'Restore project' : 'Archive project'} onClick={() => onArchive(p)}>
                    {p.status === 'Archived' ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Delete project" className="ml-auto" onClick={() => onDelete(p)}>
                    <Trash2 className="h-4 w-4 text-danger" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ProjectForm open={formOpen} onClose={() => setFormOpen(false)} project={editing} />
    </>
  );
}
