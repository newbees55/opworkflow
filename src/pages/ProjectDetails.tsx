import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ChevronRight, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Platform } from '@/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress';
import { EmptyState, SkeletonBlock } from '@/components/ui/feedback';
import { ProjectForm } from '@/components/projects/ProjectForm';
import { PlatformForm } from '@/components/platforms/PlatformForm';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast } from '@/store/uiStore';
import { useProgressMap } from '@/hooks/useProgress';
import { fmtDate } from '@/utils/date';

export default function ProjectDetails() {
  const { projectId } = useParams();
  const { projects, platforms, loaded, deletePlatform } = useProjectStore();
  const ops = useOpStore((s) => s.ops);
  const progress = useProgressMap();
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [platformFormOpen, setPlatformFormOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState<Platform | undefined>();

  if (!loaded) return <SkeletonBlock className="h-64" />;
  const project = projects.find((p) => p.id === projectId);
  if (!project) return <Navigate to="/projects" replace />;

  const myPlatforms = platforms.filter((p) => p.projectId === project.id);
  const myOps = ops.filter((o) => o.projectId === project.id);
  const overall = myOps.length
    ? Math.round(myOps.reduce((s, o) => s + (progress.get(o.id)?.percent ?? 0), 0) / myOps.length)
    : 0;

  const onDeletePlatform = async (pl: Platform) => {
    const count = myOps.filter((o) => o.platformId === pl.id).length;
    const ok = await confirmAction({
      title: `Delete platform ${pl.name}?`,
      description: `This also deletes ${count} OP(s) on this platform with their reviews and comments. This cannot be undone.`,
      confirmLabel: 'Delete platform',
      danger: true,
    });
    if (!ok) return;
    try {
      await deletePlatform(pl.id);
      toast.success('Platform deleted');
    } catch {
      toast.error('Could not delete platform');
    }
  };

  return (
    <>
      <PageHeader
        title={`${project.code} – ${project.name}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={project.status} />
            {project.isDemo && <Badge tone="warning">DEMO</Badge>}
            <span>{project.client || 'No client set'}</span>
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => setProjectFormOpen(true)}>
              <Pencil className="h-4 w-4" /> Edit project
            </Button>
            <Button
              onClick={() => {
                setEditingPlatform(undefined);
                setPlatformFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add platform
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Project information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
            <Info label="Start date" value={fmtDate(project.startDate)} />
            <Info label="Target completion" value={fmtDate(project.targetDate)} />
            <Info label="Platforms / OPs" value={`${myPlatforms.length} / ${myOps.length}`} />
            <div className="sm:col-span-3">
              <Info label="Description" value={project.description || '—'} />
            </div>
            {project.remarks && (
              <div className="sm:col-span-3">
                <Info label="Remarks" value={project.remarks} />
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Overall completion</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{overall}%</p>
            <ProgressBar value={overall} className="mt-3" />
            <p className="mt-3 text-xs text-muted">Average of OP progress across {myOps.length} OP(s).</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Document workflow</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          {project.workflow.map((m, i) => (
            <span key={m.id} className="flex items-center gap-2">
              {i > 0 && <ChevronRight className="h-4 w-4 text-muted" />}
              <span className="rounded-xl border border-line bg-elevated px-3 py-1.5 text-xs" title={m.description}>
                <span className="font-semibold">{m.name}</span>
                <span className="ml-2 text-muted">{m.defaultCycles.join(', ')}</span>
              </span>
            </span>
          ))}
        </CardContent>
      </Card>

      <h2 className="mb-3 text-sm font-semibold">Platforms</h2>
      {myPlatforms.length === 0 ? (
        <EmptyState
          icon={<Layers className="h-8 w-8" />}
          title="No platforms yet"
          description="Add a platform to start creating Operating Procedures under this project."
          action={
            <Button
              onClick={() => {
                setEditingPlatform(undefined);
                setPlatformFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add platform
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {myPlatforms.map((pl) => {
            const plOps = myOps.filter((o) => o.platformId === pl.id);
            const pct = plOps.length
              ? Math.round(plOps.reduce((s, o) => s + (progress.get(o.id)?.percent ?? 0), 0) / plOps.length)
              : 0;
            return (
              <Card key={pl.id} className="flex flex-col p-5 transition-colors hover:border-primary/50">
                <Link to={`/projects/${project.id}/platforms/${pl.id}`} className="flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-primary">{pl.code}</p>
                      <h3 className="truncate text-sm font-semibold">{pl.name}</h3>
                      <p className="mt-0.5 text-xs text-muted">{pl.type}</p>
                    </div>
                    <StatusBadge status={pl.status} />
                  </div>
                  <p className="mt-3 text-xs text-muted">{plOps.length} OP(s)</p>
                  <div className="mt-2 flex items-center gap-3">
                    <ProgressBar value={pct} />
                    <span className="text-xs font-medium">{pct}%</span>
                  </div>
                </Link>
                <div className="mt-4 flex items-center gap-1 border-t border-line pt-3">
                  <Button size="sm" variant="ghost" asChild>
                    <Link to={`/projects/${project.id}/platforms/${pl.id}`}>Open OPs</Link>
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Edit platform"
                    onClick={() => {
                      setEditingPlatform(pl);
                      setPlatformFormOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Delete platform" className="ml-auto" onClick={() => onDeletePlatform(pl)}>
                    <Trash2 className="h-4 w-4 text-danger" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ProjectForm open={projectFormOpen} onClose={() => setProjectFormOpen(false)} project={project} />
      <PlatformForm
        open={platformFormOpen}
        onClose={() => setPlatformFormOpen(false)}
        projectId={project.id}
        platform={editingPlatform}
      />
    </>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap">{value}</p>
    </div>
  );
}
