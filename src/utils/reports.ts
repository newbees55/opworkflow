import type { Platform, Project, ReviewComment, ReviewCycle, OP, Task, WorkLog, ActivityEntry } from '@/types';
import { effectiveStatus, isDone, type OPProgress } from './progress';
import { fmtDate, isOverdue } from './date';

export type Cell = string | number;
export type ReportId = 'project' | 'op' | 'comments' | 'monthly';

export interface Report {
  id: ReportId;
  title: string;
  summary: [string, string][];
  columns: string[];
  rows: Cell[][];
}

export interface ReportData {
  projects: Project[];
  platforms: Platform[];
  ops: OP[];
  reviews: ReviewCycle[];
  comments: ReviewComment[];
  progress: Map<string, OPProgress>;
  logs: WorkLog[];
  tasks: Task[];
  activity: ActivityEntry[];
}

export interface ReportFilters {
  projectId: string;
  /** yyyy-MM */
  month: string;
}

const dash = (v: string | undefined | null): string => (v && v.trim() ? v : '—');

export function buildProjectReport(d: ReportData, f: ReportFilters): Report {
  const projects = d.projects.filter((p) => !f.projectId || p.id === f.projectId);
  const rows: Cell[][] = [];
  let platformCount = 0;
  let opCount = 0;
  let pctSum = 0;

  for (const p of projects) {
    for (const pl of d.platforms.filter((x) => x.projectId === p.id)) {
      platformCount++;
      const plOps = d.ops.filter((o) => o.platformId === pl.id);
      if (plOps.length === 0) {
        rows.push([p.code, `${pl.name} (${pl.code})`, '(no OPs)', '—', '—', '—', '—']);
        continue;
      }
      for (const op of plOps) {
        const prog = d.progress.get(op.id);
        opCount++;
        pctSum += prog?.percent ?? 0;
        rows.push([
          p.code,
          `${pl.name} (${pl.code})`,
          op.title,
          dash(op.documentNumber),
          prog ? effectiveStatus(op, prog) : '—',
          prog ? `${prog.percent}%` : '0%',
          prog?.current?.milestone.name ?? (prog && prog.total ? 'Complete' : '—'),
        ]);
      }
    }
  }

  const summary: [string, string][] = [];
  if (projects.length === 1) {
    const p = projects[0];
    summary.push(['Project', `${p.code} – ${p.name}`], ['Client', dash(p.client)], ['Status', p.status]);
    summary.push(['Start / Target', `${fmtDate(p.startDate)} / ${fmtDate(p.targetDate)}`]);
    summary.push(['Workflow', p.workflow.map((m) => m.name).join(' → ')]);
  } else {
    summary.push(['Projects', String(projects.length)]);
  }
  summary.push(['Platforms', String(platformCount)], ['OPs', String(opCount)]);
  summary.push(['Overall progress', `${opCount ? Math.round(pctSum / opCount) : 0}%`]);

  return {
    id: 'project',
    title: 'Project Progress Report',
    summary,
    columns: ['Project', 'Platform', 'OP', 'Document No.', 'Status', 'Progress', 'Current milestone'],
    rows,
  };
}

export function buildOPReport(d: ReportData, f: ReportFilters): Report {
  const rows: Cell[][] = [];
  for (const op of d.ops.filter((o) => !f.projectId || o.projectId === f.projectId)) {
    const project = d.projects.find((p) => p.id === op.projectId);
    const platform = d.platforms.find((p) => p.id === op.platformId);
    const prog = d.progress.get(op.id);
    let reviewStatus = 'No review cycles';
    if (prog?.current) {
      const active = prog.current.cycles.find((c) => !isDone(c.status)) ?? prog.current.cycles[prog.current.cycles.length - 1];
      if (active) reviewStatus = `${active.name}: ${active.status}`;
    } else if (prog && prog.total > 0) reviewStatus = 'All complete';

    const actions: string[] = [];
    for (const r of prog?.outstandingReviews ?? []) actions.push(r.nextAction ? `${r.name}: ${r.nextAction}` : `${r.name} – ${r.status}`);
    const openComments = d.comments.filter((c) => c.opId === op.id && c.status !== 'Closed').length;
    if (openComments) actions.push(`${openComments} open comment(s)`);

    rows.push([
      project?.code ?? '—',
      platform?.name ?? '—',
      op.title,
      dash(op.documentNumber),
      prog?.current?.milestone.name ?? (prog && prog.total ? 'Complete' : '—'),
      reviewStatus,
      dash(op.currentRevision),
      actions.length ? actions.join('; ') : '—',
    ]);
  }
  const complete = d.ops.filter((o) => {
    const prog = d.progress.get(o.id);
    return (!f.projectId || o.projectId === f.projectId) && prog && effectiveStatus(o, prog) === 'Completed';
  }).length;
  return {
    id: 'op',
    title: 'OP Tracking Report',
    summary: [
      ['OPs listed', String(rows.length)],
      ['Completed', String(complete)],
    ],
    columns: ['Project', 'Platform', 'OP', 'Document No.', 'Current milestone', 'Review status', 'Revision', 'Outstanding actions'],
    rows,
  };
}

export function buildCommentsReport(d: ReportData, f: ReportFilters): Report {
  const scoped = d.comments.filter((c) => {
    const op = d.ops.find((o) => o.id === c.opId);
    return op && (!f.projectId || op.projectId === f.projectId) && c.status !== 'Closed';
  });
  const rows: Cell[][] = scoped
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
    .map((c) => {
      const op = d.ops.find((o) => o.id === c.opId);
      const project = d.projects.find((p) => p.id === op?.projectId);
      const m = project?.workflow.find((x) => x.id === c.milestoneId);
      const r = d.reviews.find((x) => x.id === c.reviewCycleId);
      return [
        c.reference,
        op?.title ?? '—',
        m ? (r ? `${m.name} · ${r.name}` : m.name) : '—',
        dash(c.reviewer),
        c.description.length > 140 ? `${c.description.slice(0, 137)}…` : c.description,
        dash(c.responsiblePerson),
        fmtDate(c.dueDate),
        c.status,
        isOverdue(c.dueDate) ? 'Yes' : '',
      ];
    });
  return {
    id: 'comments',
    title: 'Outstanding Comments Report',
    summary: [
      ['Open comments', String(scoped.length)],
      ['Pending responses (Open / In Progress)', String(scoped.filter((c) => c.status === 'Open' || c.status === 'In Progress').length)],
      ['Overdue', String(scoped.filter((c) => isOverdue(c.dueDate)).length)],
    ],
    columns: ['Ref', 'OP', 'Review stage', 'Reviewer', 'Comment', 'Responsible', 'Due', 'Status', 'Overdue'],
    rows,
  };
}

export function buildMonthlyReport(d: ReportData, f: ReportFilters): Report {
  const logs = d.logs
    .filter((l) => l.date.startsWith(f.month) && (!f.projectId || l.projectId === f.projectId))
    .sort((a, b) => a.date.localeCompare(b.date));
  const rows: Cell[][] = logs.map((l) => [
    fmtDate(l.date),
    d.projects.find((p) => p.id === l.projectId)?.code ?? '—',
    d.platforms.find((p) => p.id === l.platformId)?.name ?? '—',
    d.ops.find((o) => o.id === l.opId)?.title ?? '—',
    l.title,
    l.category,
    l.hours ?? '',
  ]);
  const hours = logs.reduce((s, l) => s + (l.hours ?? 0), 0);
  const projectCodes = [...new Set(logs.map((l) => d.projects.find((p) => p.id === l.projectId)?.code).filter((c): c is string => !!c))];
  const opIds = new Set<string>(logs.map((l) => l.opId).filter(Boolean));
  for (const a of d.activity) {
    if (a.opId && a.createdAt.startsWith(f.month) && (!f.projectId || a.projectId === f.projectId)) opIds.add(a.opId);
  }
  const completed = d.tasks.filter(
    (t) => t.status === 'Completed' && t.updatedAt.startsWith(f.month) && (!f.projectId || t.projectId === f.projectId),
  );
  return {
    id: 'monthly',
    title: `Monthly Work Summary – ${f.month}`,
    summary: [
      ['Daily entries', String(logs.length)],
      ['Total recorded hours', String(Math.round(hours * 10) / 10)],
      ['Projects worked on', projectCodes.length ? projectCodes.join(', ') : '—'],
      ['OPs updated', String(opIds.size)],
      ['Completed tasks', completed.length ? `${completed.length}: ${completed.map((t) => t.title).join('; ')}` : '0'],
    ],
    columns: ['Date', 'Project', 'Platform', 'OP', 'Activity', 'Category', 'Hours'],
    rows,
  };
}

export function buildReport(id: ReportId, d: ReportData, f: ReportFilters): Report {
  switch (id) {
    case 'project':
      return buildProjectReport(d, f);
    case 'op':
      return buildOPReport(d, f);
    case 'comments':
      return buildCommentsReport(d, f);
    default:
      return buildMonthlyReport(d, f);
  }
}
