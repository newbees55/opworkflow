import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, CheckCircle2, Clock, FileText, FolderKanban, Layers, ListTodo, Sparkles } from 'lucide-react';
import { addDays, format, parseISO, startOfMonth, subDays, subMonths } from 'date-fns';
import { db } from '@/database/db';
import type { Task, WorkLog } from '@/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { StatusBadge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/progress';
import { EmptyState, SkeletonBlock } from '@/components/ui/feedback';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { toast } from '@/store/uiStore';
import { useProgressMap } from '@/hooks/useProgress';
import { effectiveStatus } from '@/utils/progress';
import { loadDemoData } from '@/utils/demoData';
import { opPath, projectColor } from '@/utils/constants';
import { fmtDate, fmtDateTime, isOverdue, timeAgo, todayStr } from '@/utils/date';

type Range = 'all' | '30' | '90' | 'custom';

const AXIS = { fill: 'rgb(148 163 184)', fontSize: 11 };
const TOOLTIP_STYLE = {
  backgroundColor: 'rgb(23 36 58)',
  border: '1px solid rgb(38 52 73)',
  borderRadius: 12,
  color: '#F8FAFC',
  fontSize: 12,
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { projects, platforms, loaded } = useProjectStore();
  const { ops, reviews, comments, activity, loaded: opsLoaded } = useOpStore();
  const progress = useProgressMap();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [range, setRange] = useState<Range>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState(todayStr());
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([db.tasks.toArray(), db.workLogs.toArray()]).then(([t, l]) => {
      if (live) {
        setTasks(t);
        setLogs(l);
      }
    });
    return () => {
      live = false;
    };
  }, [ops, reviews, comments, projects]);

  const inRange = useMemo(() => {
    if (range === 'all') return () => true;
    const end = range === 'custom' ? (to || '9999-12-31') : '9999-12-31';
    const start =
      range === 'custom' ? from || '0000-01-01' : format(subDays(new Date(), Number(range)), 'yyyy-MM-dd');
    return (iso: string) => {
      const day = iso.slice(0, 10);
      return day >= start && day <= end;
    };
  }, [range, from, to]);

  const activeProjects = projects.filter((p) => p.status !== 'Archived');
  const activeIds = new Set(activeProjects.map((p) => p.id));
  const activeOps = ops.filter((o) => activeIds.has(o.projectId));
  const activePlatforms = platforms.filter((p) => activeIds.has(p.projectId));

  const statusOf = (opId: string) => {
    const op = activeOps.find((o) => o.id === opId);
    const prog = progress.get(opId);
    return op && prog ? effectiveStatus(op, prog) : 'Not Started';
  };
  const completedOps = activeOps.filter((o) => statusOf(o.id) === 'Completed').length;
  const inProgressOps = activeOps.filter((o) => statusOf(o.id) === 'In Progress').length;

  const openTasks = tasks.filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled');
  const openComments = comments.filter((c) => c.status !== 'Closed');
  const awaitingReturn = reviews.filter((r) => r.status === 'Comments Received');
  const pendingActions = openTasks.length + openComments.length + awaitingReturn.length;

  // ---- charts ----
  const completionByProject = activeProjects.map((p, i) => {
    const mine = activeOps.filter((o) => o.projectId === p.id);
    const pct = mine.length ? Math.round(mine.reduce((s, o) => s + (progress.get(o.id)?.percent ?? 0), 0) / mine.length) : 0;
    return { name: p.code, completion: pct, color: projectColor(i) };
  });

  const milestoneDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of activeOps) {
      const prog = progress.get(o.id);
      if (!prog) continue;
      const key = prog.current ? prog.current.milestone.name : 'Completed';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [activeOps, progress]);

  const monthly = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => startOfMonth(subMonths(new Date(), 5 - i)));
    return months.map((m) => {
      const key = format(m, 'yyyy-MM');
      const entries = logs.filter((l) => l.date.startsWith(key) && inRange(l.date));
      return {
        month: format(m, 'MMM yy'),
        entries: entries.length,
        hours: Math.round(entries.reduce((s, l) => s + (l.hours ?? 0), 0) * 10) / 10,
      };
    });
  }, [logs, inRange]);

  const tasksByStatus = (['To Do', 'In Progress', 'Waiting'] as const).map((s) => ({
    status: s,
    count: tasks.filter((t) => t.status === s).length,
  }));

  // ---- lists ----
  const soon = format(addDays(new Date(), 14), 'yyyy-MM-dd');
  const upcoming = [
    ...openTasks
      .filter((t) => t.dueDate && !isOverdue(t.dueDate) && t.dueDate <= soon)
      .map((t) => ({ key: `t${t.id}`, label: t.title, date: t.dueDate, kind: 'Task', to: '/tasks' })),
    ...activeProjects
      .filter((p) => p.targetDate && !isOverdue(p.targetDate) && p.targetDate <= soon && p.status !== 'Completed')
      .map((p) => ({ key: `p${p.id}`, label: `${p.code} target completion`, date: p.targetDate, kind: 'Project', to: `/projects/${p.id}` })),
    ...openComments
      .filter((c) => c.dueDate && !isOverdue(c.dueDate) && c.dueDate <= soon)
      .map((c) => {
        const op = ops.find((o) => o.id === c.opId);
        return { key: `c${c.id}`, label: `Comment ${c.reference}`, date: c.dueDate, kind: 'Comment', to: op ? opPath(op) : '/projects' };
      }),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const overdueTasks = openTasks.filter((t) => isOverdue(t.dueDate)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const awaitingNND = reviews
    .filter((r) => ['Submitted', 'Under Review', 'Resubmitted'].includes(r.status))
    .flatMap((r) => {
      const op = activeOps.find((o) => o.id === r.opId);
      return op ? [{ r, op }] : [];
    });
  const recentOps = [...activeOps].filter((o) => inRange(o.updatedAt)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
  const recentActivity = activity.filter((a) => inRange(a.createdAt)).slice(0, 8);

  if (!loaded || !opsLoaded) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonBlock key={i} className="h-28" />
        ))}
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <>
        <PageHeader title="Dashboard" subtitle="Your offshore OP workspace at a glance" />
        <EmptyState
          icon={<Sparkles className="h-9 w-9" />}
          title="Welcome to OP Workspace"
          description="Create a project to get started, or load fictional demo data (clearly labelled, removable any time) to explore every feature."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => navigate('/projects')}>Create a project</Button>
              <Button
                variant="secondary"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await loadDemoData();
                    await Promise.all([useProjectStore.getState().load(), useOpStore.getState().load()]);
                    toast.success('Demo data loaded');
                  } catch {
                    toast.error('Could not load demo data');
                  } finally {
                    setSeeding(false);
                  }
                }}
              >
                {seeding ? 'Loading…' : 'Load demo data'}
              </Button>
            </div>
          }
        />
      </>
    );
  }

  const stats = [
    { label: 'Total Projects', value: activeProjects.length, icon: FolderKanban, tone: 'text-primary', to: '/projects' },
    { label: 'Total Platforms', value: activePlatforms.length, icon: Layers, tone: 'text-secondary', to: '/projects' },
    { label: 'Operating Procedures', value: activeOps.length, icon: FileText, tone: 'text-primary', to: '/projects' },
    { label: 'Completed OPs', value: completedOps, icon: CheckCircle2, tone: 'text-success', to: '/projects' },
    { label: 'In Progress OPs', value: inProgressOps, icon: Clock, tone: 'text-warning', to: '/projects' },
    { label: 'Pending Actions', value: pendingActions, icon: ListTodo, tone: 'text-danger', to: '/tasks' },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Live overview calculated from your local data"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={range} onChange={(e) => setRange(e.target.value as Range)} className="h-9 w-40" aria-label="Date filter">
              <option value="all">All time</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="custom">Custom range</option>
            </Select>
            {range === 'custom' && (
              <>
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-40" aria-label="From date" />
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-40" aria-label="To date" />
              </>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map(({ label, value, icon: Icon, tone, to }) => (
          <Link key={label} to={to}>
            <Card className="p-4 transition-colors hover:border-primary/50">
              <Icon className={`h-5 w-5 ${tone}`} />
              <p className="mt-3 text-2xl font-semibold">{value}</p>
              <p className="text-xs text-muted">{label}</p>
            </Card>
          </Link>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted">
        Pending actions = open tasks ({openTasks.length}) + open comments ({openComments.length}) + reviews with comments received ({awaitingReturn.length}).
        Archived projects are excluded.
      </p>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Project progress</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-2">
          {activeProjects.length === 0 && <p className="text-sm text-muted">No active projects.</p>}
          {activeProjects.map((p, i) => {
            const stat = completionByProject[i];
            return (
              <Link key={p.id} to={`/projects/${p.id}`} className="rounded-xl border border-line p-4 transition-colors hover:border-primary/50">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium" style={{ color: stat.color }}>
                      {p.code}
                    </p>
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <p className="mt-2 text-xs text-muted">
                  {platforms.filter((x) => x.projectId === p.id).length} platform(s) · {ops.filter((o) => o.projectId === p.id).length} OP(s)
                </p>
                <div className="mt-3 flex items-center gap-3">
                  <ProgressBar value={stat.completion} color={stat.color} />
                  <span className="w-10 text-right text-xs font-medium">{stat.completion}%</span>
                </div>
              </Link>
            );
          })}
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ChartCard title="OP completion by project (%)" empty={completionByProject.length === 0}>
          <BarChart data={completionByProject}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(38 52 73)" vertical={false} />
            <XAxis dataKey="name" tick={AXIS} />
            <YAxis domain={[0, 100]} tick={AXIS} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgb(255 255 255 / 0.05)' }} />
            <Bar dataKey="completion" name="Completion %" radius={[6, 6, 0, 0]}>
              {completionByProject.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>

        <ChartCard title="Current milestone distribution" empty={milestoneDistribution.length === 0}>
          <BarChart data={milestoneDistribution}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(38 52 73)" vertical={false} />
            <XAxis dataKey="name" tick={AXIS} />
            <YAxis allowDecimals={false} tick={AXIS} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgb(255 255 255 / 0.05)' }} />
            <Bar dataKey="count" name="OPs" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Monthly work activity (last 6 months)" empty={logs.length === 0}>
          <BarChart data={monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(38 52 73)" vertical={false} />
            <XAxis dataKey="month" tick={AXIS} />
            <YAxis allowDecimals={false} tick={AXIS} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgb(255 255 255 / 0.05)' }} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="entries" name="Log entries" fill="#3B82F6" radius={[6, 6, 0, 0]} />
            <Bar dataKey="hours" name="Hours" fill="#22C55E" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Outstanding tasks" empty={tasks.length === 0}>
          <BarChart data={tasksByStatus} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="rgb(38 52 73)" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={AXIS} />
            <YAxis type="category" dataKey="status" tick={AXIS} width={80} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgb(255 255 255 / 0.05)' }} />
            <Bar dataKey="count" name="Tasks" fill="#F59E0B" radius={[0, 6, 6, 0]} />
          </BarChart>
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ListCard title="Upcoming deadlines (14 days)" empty="Nothing due in the next two weeks.">
          {upcoming.map((u) => (
            <Row key={u.key} to={u.to} primary={u.label} secondary={`${u.kind} · ${fmtDate(u.date)}`} />
          ))}
        </ListCard>
        <ListCard title="Overdue tasks" empty="No overdue tasks." danger={overdueTasks.length > 0}>
          {overdueTasks.map((t) => (
            <Row key={t.id} to="/tasks" primary={t.title} secondary={`Due ${fmtDate(t.dueDate)} · ${t.priority}`} icon={<AlertCircle className="h-4 w-4 text-danger" />} />
          ))}
        </ListCard>
        <ListCard title="OPs awaiting NND review" empty="No OPs are waiting on a reviewer.">
          {awaitingNND.map(({ r, op }) => (
            <Row key={r.id} to={opPath(op)} primary={op.title} secondary={`${r.name} · ${r.status}${r.submissionDate ? ` · since ${fmtDate(r.submissionDate)}` : ''}`} />
          ))}
        </ListCard>
        <ListCard title="Recently updated documents" empty="No recent updates in this period.">
          {recentOps.map((o) => (
            <Row key={o.id} to={opPath(o)} primary={o.title} secondary={`Updated ${timeAgo(o.updatedAt)} · ${fmtDate(o.updatedAt)}`} />
          ))}
        </ListCard>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent>
            {recentActivity.length === 0 ? (
              <p className="text-sm text-muted">No activity in this period.</p>
            ) : (
              <ul className="divide-y divide-line">
                {recentActivity.map((a) => {
                  const op = ops.find((o) => o.id === a.opId);
                  const to = op ? opPath(op) : a.projectId ? `/projects/${a.projectId}` : '/projects';
                  return (
                    <li key={a.id}>
                      <Link to={to} className="flex items-start justify-between gap-4 py-2.5 text-sm hover:text-primary">
                        <span className="min-w-0">
                          {a.message}
                          {op && <span className="ml-2 text-xs text-muted">· {op.title}</span>}
                        </span>
                        <span className="shrink-0 text-xs text-muted">{fmtDateTime(a.createdAt)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function ChartCard({ title, empty, children }: { title: string; empty: boolean; children: React.ReactElement }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="py-12 text-center text-xs text-muted">No data yet.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              {children}
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ListCard({
  title,
  empty,
  danger,
  children,
}: {
  title: string;
  empty: string;
  danger?: boolean;
  children: React.ReactNode;
}) {
  const items = Array.isArray(children) ? children : [children];
  const has = items.filter(Boolean).length > 0;
  return (
    <Card className={danger ? 'border-danger/40' : undefined}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{has ? <ul className="divide-y divide-line">{children}</ul> : <p className="text-sm text-muted">{empty}</p>}</CardContent>
    </Card>
  );
}

function Row({ to, primary, secondary, icon }: { to: string; primary: string; secondary: string; icon?: React.ReactNode }) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-3 py-2.5 hover:text-primary">
        {icon}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{primary}</span>
          <span className="block truncate text-xs text-muted">{secondary}</span>
        </span>
      </Link>
    </li>
  );
}
