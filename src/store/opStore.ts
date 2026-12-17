import { create } from 'zustand';
import { db } from '@/database/db';
import type {
  ActivityEntry,
  OP,
  Project,
  ReviewComment,
  ReviewCycle,
  ReviewStatus,
  Revision,
} from '@/types';
import { nowISO, todayStr, uid } from '@/utils/date';

export type OPInput = Omit<OP, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>;
export type CommentInput = Omit<ReviewComment, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>;
export type RevisionInput = Omit<Revision, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>;

interface OPState {
  ops: OP[];
  reviews: ReviewCycle[];
  comments: ReviewComment[];
  revisions: Revision[];
  activity: ActivityEntry[];
  loaded: boolean;
  load: () => Promise<void>;
  addOP: (data: OPInput, project: Project) => Promise<OP>;
  updateOP: (id: string, patch: Partial<OPInput>) => Promise<void>;
  deleteOP: (id: string) => Promise<void>;
  duplicateOP: (id: string) => Promise<OP | null>;
  updateReview: (id: string, patch: Partial<ReviewCycle>) => Promise<void>;
  /** Align existing OPs of a project with its (edited) workflow template. */
  syncWorkflow: (projectId: string) => Promise<void>;
  addReview: (opId: string, milestoneId: string, name: string) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;
  logActivity: (entry: Omit<ActivityEntry, 'id' | 'createdAt'>) => Promise<void>;
  addComment: (data: CommentInput) => Promise<void>;
  updateComment: (id: string, patch: Partial<CommentInput>) => Promise<void>;
  deleteComment: (id: string) => Promise<void>;
  addRevision: (data: RevisionInput, setCurrent: boolean) => Promise<void>;
  updateRevision: (id: string, patch: Partial<RevisionInput>, setCurrent: boolean) => Promise<void>;
  deleteRevision: (id: string) => Promise<void>;
}

function buildReviews(op: OP, project: Project): ReviewCycle[] {
  const now = nowISO();
  const out: ReviewCycle[] = [];
  for (const m of project.workflow) {
    m.defaultCycles.forEach((name, i) => {
      out.push({
        id: uid(),
        opId: op.id,
        milestoneId: m.id,
        order: i,
        name,
        revisionNumber: '',
        submissionDate: '',
        returnedDate: '',
        status: 'Not Started',
        reviewer: '',
        remarks: '',
        nextAction: '',
        createdAt: now,
        updatedAt: now,
      });
    });
  }
  return out;
}

export const useOpStore = create<OPState>((set, get) => ({
  ops: [],
  reviews: [],
  comments: [],
  revisions: [],
  activity: [],
  loaded: false,

  load: async () => {
    const [ops, reviews, comments, revisions, activity] = await Promise.all([
      db.ops.toArray(),
      db.reviews.toArray(),
      db.comments.toArray(),
      db.revisions.toArray(),
      db.activity.orderBy('createdAt').reverse().toArray(),
    ]);
    set({ ops, reviews, comments, revisions, activity, loaded: true });
  },

  addComment: async (data) => {
    const now = nowISO();
    let reference = data.reference.trim();
    if (!reference) {
      const n = (await db.comments.where('opId').equals(data.opId).count()) + 1;
      reference = `C-${String(n).padStart(3, '0')}`;
    }
    await db.comments.add({ ...data, reference, id: uid(), createdAt: now, updatedAt: now });
    const op = await db.ops.get(data.opId);
    if (op) {
      await db.ops.update(op.id, { updatedAt: now });
      await get().logActivity({ opId: op.id, projectId: op.projectId, kind: 'comment', message: `Comment ${reference} added` });
    }
    await get().load();
  },

  updateComment: async (id, patch) => {
    const before = await db.comments.get(id);
    if (!before) return;
    const now = nowISO();
    await db.comments.update(id, { ...patch, updatedAt: now });
    const op = await db.ops.get(before.opId);
    if (op) {
      await db.ops.update(op.id, { updatedAt: now });
      if (patch.status && patch.status !== before.status) {
        await get().logActivity({
          opId: op.id,
          projectId: op.projectId,
          kind: 'comment',
          message:
            patch.status === 'Closed'
              ? `Comment ${before.reference} closed`
              : `Comment ${before.reference}: ${before.status} → ${patch.status}`,
        });
      }
    }
    await get().load();
  },

  deleteComment: async (id) => {
    const c = await db.comments.get(id);
    if (!c) return;
    await db.comments.delete(id);
    const op = await db.ops.get(c.opId);
    if (op) {
      await get().logActivity({ opId: op.id, projectId: op.projectId, kind: 'comment', message: `Comment ${c.reference} deleted` });
    }
    await get().load();
  },

  addRevision: async (data, setCurrent) => {
    const now = nowISO();
    await db.revisions.add({ ...data, id: uid(), createdAt: now, updatedAt: now });
    const op = await db.ops.get(data.opId);
    if (op) {
      await db.ops.update(op.id, { updatedAt: now, ...(setCurrent ? { currentRevision: data.revisionNumber } : {}) });
      await get().logActivity({ opId: op.id, projectId: op.projectId, kind: 'revision', message: `Revision ${data.revisionNumber} recorded` });
    }
    await get().load();
  },

  updateRevision: async (id, patch, setCurrent) => {
    const before = await db.revisions.get(id);
    if (!before) return;
    const now = nowISO();
    await db.revisions.update(id, { ...patch, updatedAt: now });
    const op = await db.ops.get(before.opId);
    if (op) {
      const rev = patch.revisionNumber ?? before.revisionNumber;
      await db.ops.update(op.id, { updatedAt: now, ...(setCurrent ? { currentRevision: rev } : {}) });
      await get().logActivity({ opId: op.id, projectId: op.projectId, kind: 'revision', message: `Revision ${rev} updated` });
    }
    await get().load();
  },

  deleteRevision: async (id) => {
    const r = await db.revisions.get(id);
    if (!r) return;
    await db.revisions.delete(id);
    const op = await db.ops.get(r.opId);
    if (op) {
      await get().logActivity({ opId: op.id, projectId: op.projectId, kind: 'revision', message: `Revision ${r.revisionNumber} deleted` });
    }
    await get().load();
  },

  logActivity: async (entry) => {
    await db.activity.add({ ...entry, id: uid(), createdAt: nowISO() });
  },

  addOP: async (data, project) => {
    const now = nowISO();
    const op: OP = { ...data, id: uid(), createdAt: now, updatedAt: now };
    const reviews = buildReviews(op, project);
    await db.transaction('rw', [db.ops, db.reviews, db.activity], async () => {
      await db.ops.add(op);
      await db.reviews.bulkAdd(reviews);
      await db.activity.add({
        id: uid(),
        opId: op.id,
        projectId: op.projectId,
        kind: 'op',
        message: `OP created: ${op.title}`,
        createdAt: now,
      });
    });
    await get().load();
    return op;
  },

  updateOP: async (id, patch) => {
    await db.ops.update(id, { ...patch, updatedAt: nowISO() });
    const op = await db.ops.get(id);
    if (op) {
      await get().logActivity({ opId: id, projectId: op.projectId, kind: 'op', message: 'OP details updated' });
    }
    await get().load();
  },

  deleteOP: async (id) => {
    await db.transaction('rw', [db.ops, db.reviews, db.comments, db.revisions, db.activity, db.workLogs, db.tasks], async () => {
      await db.reviews.where('opId').equals(id).delete();
      await db.comments.where('opId').equals(id).delete();
      await db.revisions.where('opId').equals(id).delete();
      await db.activity.where('opId').equals(id).delete();
      await db.workLogs.where('opId').equals(id).modify({ opId: '' });
      await db.tasks.where('opId').equals(id).modify({ opId: '' });
      await db.ops.delete(id);
    });
    await get().load();
  },

  duplicateOP: async (id) => {
    const src = await db.ops.get(id);
    if (!src) return null;
    const project = await db.projects.get(src.projectId);
    if (!project) return null;
    const { id: _id, createdAt: _c, updatedAt: _u, isDemo: _d, ...rest } = src;
    return get().addOP({ ...rest, title: `${src.title} (Copy)`, documentNumber: '', currentRevision: 'A' }, project);
  },

  addReview: async (opId, milestoneId, name) => {
    const existing = await db.reviews.where('opId').equals(opId).filter((r) => r.milestoneId === milestoneId).toArray();
    const now = nowISO();
    await db.reviews.add({
      id: uid(),
      opId,
      milestoneId,
      order: existing.length ? Math.max(...existing.map((r) => r.order)) + 1 : 0,
      name,
      revisionNumber: '',
      submissionDate: '',
      returnedDate: '',
      status: 'Not Started',
      reviewer: '',
      remarks: '',
      nextAction: '',
      createdAt: now,
      updatedAt: now,
    });
    const op = await db.ops.get(opId);
    if (op) {
      await db.ops.update(opId, { updatedAt: now });
      await get().logActivity({ opId, projectId: op.projectId, kind: 'milestone', message: `Review cycle added: ${name}` });
    }
    await get().load();
  },

  deleteReview: async (id) => {
    const r = await db.reviews.get(id);
    if (!r) return;
    await db.reviews.delete(id);
    const op = await db.ops.get(r.opId);
    if (op) {
      await db.ops.update(op.id, { updatedAt: nowISO() });
      await get().logActivity({ opId: op.id, projectId: op.projectId, kind: 'milestone', message: `Review cycle removed: ${r.name}` });
    }
    await get().load();
  },

  syncWorkflow: async (projectId) => {
    const project = await db.projects.get(projectId);
    if (!project) return;
    const validIds = new Set(project.workflow.map((m) => m.id));
    const ops = await db.ops.where('projectId').equals(projectId).toArray();
    for (const op of ops) {
      const existing = await db.reviews.where('opId').equals(op.id).toArray();
      const stale = existing.filter((r) => !validIds.has(r.milestoneId)).map((r) => r.id);
      if (stale.length) await db.reviews.bulkDelete(stale);
      const have = new Set(existing.map((r) => r.milestoneId));
      const missing = buildReviews(op, project).filter((r) => !have.has(r.milestoneId));
      if (missing.length) await db.reviews.bulkAdd(missing);
    }
    await get().load();
  },

  updateReview: async (id, patch) => {
    const before = await db.reviews.get(id);
    if (!before) return;
    const next: Partial<ReviewCycle> = { ...patch, updatedAt: nowISO() };
    if (patch.status && patch.status !== before.status) {
      const s: ReviewStatus = patch.status;
      if (s === 'Submitted' || s === 'Resubmitted') {
        if (!(patch.submissionDate ?? before.submissionDate)) next.submissionDate = todayStr();
      }
      if (s === 'Comments Received' || s === 'Accepted' || s === 'Completed') {
        if (!(patch.returnedDate ?? before.returnedDate)) next.returnedDate = todayStr();
      }
    }
    await db.reviews.update(id, next);
    const op = await db.ops.get(before.opId);
    if (op) {
      await db.ops.update(op.id, { updatedAt: nowISO() });
      if (patch.status && patch.status !== before.status) {
        const kind = patch.status === 'Submitted' || patch.status === 'Resubmitted' ? 'review' : 'milestone';
        await get().logActivity({
          opId: op.id,
          projectId: op.projectId,
          kind,
          message: `${before.name}: ${before.status} → ${patch.status}`,
        });
      }
    }
    await get().load();
  },
}));
