import { db } from '@/database/db';
import type { ActivityEntry, OP, Platform, Project, ReviewCycle, ReviewStatus, Task, WorkLog } from '@/types';
import { WORKFLOW_PRESETS } from './constants';
import { nowISO, uid } from './date';
import { addDays, format, subDays } from 'date-fns';

const d = (offset: number): string => format(addDays(new Date(), offset), 'yyyy-MM-dd');

/** Inserts clearly-flagged fictional demo records (isDemo: true). */
export async function loadDemoData(): Promise<void> {
  const now = nowISO();
  const base = { createdAt: now, updatedAt: now, isDemo: true } as const;

  const mkProject = (code: string, name: string, client: string, preset: number, status: Project['status']): Project => ({
    ...base,
    id: uid(),
    code,
    name,
    description: `[DEMO] ${name}`,
    client,
    startDate: d(-120),
    targetDate: d(150),
    status,
    remarks: 'Demo data – fictional',
    workflow: WORKFLOW_PRESETS[preset].build(),
  });

  const projects = [
    mkProject('P1105', 'Marginal Field Development Project', 'Demo Operator A', 0, 'Active'),
    mkProject('P1080', 'Bayan Redevelopment', 'Demo Operator B', 1, 'Active'),
    mkProject('P8001', 'Kumang Field Development', 'Demo Operator C', 2, 'Planning'),
    mkProject('P1095', 'NC8 Development', 'Demo Operator A', 1, 'Active'),
  ];

  const mkPlatform = (p: Project, code: string, name: string, type: string): Platform => ({
    ...base,
    id: uid(),
    projectId: p.id,
    code,
    name,
    type,
    description: '[DEMO] Fictional platform',
    status: 'Active',
    remarks: '',
  });

  const platforms = [
    mkPlatform(projects[0], 'SP-SA', 'Sapih', 'Wellhead Platform'),
    mkPlatform(projects[0], 'TR-SA', 'Tiram', 'Wellhead Platform'),
    mkPlatform(projects[1], 'WG-SA', 'Wangsa', 'Central Processing Platform'),
    mkPlatform(projects[2], 'CD-SA', 'Chenda-A', 'Wellhead Platform'),
    mkPlatform(projects[3], 'HTI', 'SE-PA', 'Riser Platform'),
  ];

  const opTitles = [
    'Platform Start-up & Shutdown',
    'Well Testing Operation',
    'Wellhead Control Panel',
    'Chemical Injection System',
    'Firewater System',
    'Open Drain System',
    'Power Generation System',
  ];

  const ops: OP[] = [];
  const reviews: ReviewCycle[] = [];
  const activity: ActivityEntry[] = [];

  // Review progress scenarios, expressed as the status of each cycle in workflow order.
  const scenarios: ReviewStatus[][] = [
    ['Completed', 'Completed', 'Accepted', 'Comments Received', 'Not Started', 'Not Started'],
    ['Accepted', 'Submitted', 'Not Started', 'Not Started', 'Not Started'],
    ['In Preparation', 'Not Started', 'Not Started'],
    ['Accepted', 'Accepted', 'Accepted', 'Under Review', 'Not Started'],
    [],
  ];

  opTitles.forEach((title, i) => {
    const platform = platforms[i % platforms.length];
    const project = projects.find((p) => p.id === platform.projectId)!;
    const op: OP = {
      ...base,
      id: uid(),
      projectId: project.id,
      platformId: platform.id,
      title,
      documentNumber: `DEMO-${project.code}-OP-${String(i + 1).padStart(3, '0')}`,
      documentType: 'Operating Procedure',
      description: '[DEMO] Fictional operating procedure',
      responsiblePerson: '',
      priority: (['Medium', 'High', 'Low', 'Urgent'] as const)[i % 4],
      currentRevision: String.fromCharCode(65 + (i % 3)),
      status: 'Auto',
      remarks: '',
      updatedAt: format(subDays(new Date(), i), "yyyy-MM-dd'T'HH:mm:ss.SSSxxx"),
    };
    ops.push(op);

    const scenario = scenarios[i % scenarios.length];
    let k = 0;
    for (const m of project.workflow) {
      m.defaultCycles.forEach((name, order) => {
        const status: ReviewStatus = scenario[k++] ?? 'Not Started';
        reviews.push({
          ...base,
          id: uid(),
          opId: op.id,
          milestoneId: m.id,
          order,
          name,
          revisionNumber: status === 'Not Started' ? '' : op.currentRevision,
          submissionDate: status === 'Not Started' || status === 'In Preparation' ? '' : d(-20 + k * 3),
          returnedDate: ['Accepted', 'Completed', 'Comments Received'].includes(status) ? d(-14 + k * 3) : '',
          status,
          reviewer: '',
          remarks: '',
          nextAction: '',
        });
      });
    }
    activity.push({
      id: uid(),
      opId: op.id,
      projectId: project.id,
      kind: 'op',
      message: `OP created: ${title}`,
      createdAt: format(subDays(new Date(), i + 1), "yyyy-MM-dd'T'HH:mm:ss.SSSxxx"),
      isDemo: true,
    });
  });

  const tasks: Task[] = [
    ['Address NND 1 comments – Firewater System', 'In Progress', 'High', -2],
    ['Prepare IFR package for Well Testing OP', 'To Do', 'Urgent', 3],
    ['Follow up reviewer on Open Drain System', 'Waiting', 'Medium', 7],
    ['Update revision log', 'To Do', 'Low', -5],
  ].map(([title, status, priority, due]) => ({
    ...base,
    id: uid(),
    title: String(title),
    description: '[DEMO]',
    projectId: projects[0].id,
    platformId: platforms[0].id,
    opId: '',
    milestoneId: '',
    priority: priority as Task['priority'],
    startDate: d(-10),
    dueDate: d(Number(due)),
    status: status as Task['status'],
    remarks: '',
  }));

  const logs: WorkLog[] = Array.from({ length: 8 }, (_, i) => ({
    ...base,
    id: uid(),
    date: d(-i * 4),
    projectId: projects[i % 2].id,
    platformId: platforms[i % 2].id,
    opId: ops[i % ops.length].id,
    title: ['Document drafting', 'Comment resolution', 'Review meeting', 'Coordination'][i % 4],
    description: '[DEMO] Fictional log entry',
    category: 'Document Preparation',
    hours: 2 + (i % 4),
    outcome: '',
    followUp: '',
    remarks: '',
  }));

  await db.transaction(
    'rw',
    [db.projects, db.platforms, db.ops, db.reviews, db.activity, db.tasks, db.workLogs],
    async () => {
      await db.projects.bulkAdd(projects);
      await db.platforms.bulkAdd(platforms);
      await db.ops.bulkAdd(ops);
      await db.reviews.bulkAdd(reviews);
      await db.activity.bulkAdd(activity);
      await db.tasks.bulkAdd(tasks);
      await db.workLogs.bulkAdd(logs);
    },
  );
}

export async function removeDemoData(): Promise<void> {
  const tables = [db.projects, db.platforms, db.ops, db.reviews, db.comments, db.revisions, db.activity, db.workLogs, db.tasks, db.notes];
  await db.transaction('rw', tables, async () => {
    const demoOps = (await db.ops.filter((o) => !!o.isDemo).toArray()).map((o) => o.id);
    await db.reviews.where('opId').anyOf(demoOps).delete();
    await db.comments.where('opId').anyOf(demoOps).delete();
    await db.revisions.where('opId').anyOf(demoOps).delete();
    for (const t of tables) await t.filter((r) => !!(r as { isDemo?: boolean }).isDemo).delete();
  });
}

export async function hasDemoData(): Promise<boolean> {
  return (await db.projects.filter((p) => !!p.isDemo).count()) > 0;
}
