/** Dexie store definitions. Only indexed fields are listed. */
export const SCHEMA_V1 = {
  projects: 'id, code, status, updatedAt',
  platforms: 'id, projectId, code, status',
  ops: 'id, projectId, platformId, documentNumber, updatedAt',
  reviews: 'id, opId, milestoneId, status',
  comments: 'id, opId, milestoneId, reviewCycleId, status, dueDate',
  revisions: 'id, opId',
  activity: 'id, opId, projectId, createdAt',
  workLogs: 'id, date, projectId, platformId, opId',
  tasks: 'id, projectId, platformId, opId, status, priority, dueDate',
  notes: 'id, category, pinned, projectId, opId, updatedAt',
  settings: 'key',
} as const;

export const DB_NAME = 'op-workspace';
export const BACKUP_FORMAT = 'op-workspace-backup';
