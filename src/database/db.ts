import Dexie, { type Table } from 'dexie';
import type {
  ActivityEntry,
  Note,
  OP,
  Platform,
  Project,
  ReviewComment,
  ReviewCycle,
  Revision,
  Setting,
  Task,
  WorkLog,
} from '@/types';
import { DB_NAME } from './schema';
import { applyMigrations } from './migrations';

export class OPWorkspaceDB extends Dexie {
  projects!: Table<Project, string>;
  platforms!: Table<Platform, string>;
  ops!: Table<OP, string>;
  reviews!: Table<ReviewCycle, string>;
  comments!: Table<ReviewComment, string>;
  revisions!: Table<Revision, string>;
  activity!: Table<ActivityEntry, string>;
  workLogs!: Table<WorkLog, string>;
  tasks!: Table<Task, string>;
  notes!: Table<Note, string>;
  settings!: Table<Setting, string>;

  constructor() {
    super(DB_NAME);
    applyMigrations(this);
  }
}

export const db = new OPWorkspaceDB();

export const TABLE_NAMES = [
  'projects',
  'platforms',
  'ops',
  'reviews',
  'comments',
  'revisions',
  'activity',
  'workLogs',
  'tasks',
  'notes',
  'settings',
] as const;
