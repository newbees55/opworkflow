import { db, TABLE_NAMES } from '@/database/db';
import { BACKUP_FORMAT } from '@/database/schema';
import { CURRENT_DB_VERSION } from '@/database/migrations';

export interface BackupFile {
  format: string;
  version: number;
  exportedAt: string;
  data: Record<string, unknown[]>;
}

export type ValidationResult =
  | { ok: true; backup: BackupFile; counts: Record<string, number> }
  | { ok: false; error: string };

type TableName = (typeof TABLE_NAMES)[number];

/** Required string fields per table. */
const REQUIRED: Record<TableName, string[]> = {
  projects: ['id', 'code', 'name'],
  platforms: ['id', 'projectId', 'code', 'name'],
  ops: ['id', 'projectId', 'platformId', 'title'],
  reviews: ['id', 'opId', 'milestoneId', 'name', 'status'],
  comments: ['id', 'opId'],
  revisions: ['id', 'opId'],
  activity: ['id', 'message'],
  workLogs: ['id', 'date', 'projectId'],
  tasks: ['id', 'title'],
  notes: ['id', 'title'],
  settings: ['key'],
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export async function buildBackup(): Promise<BackupFile> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLE_NAMES) data[t] = await db.table(t).toArray();
  return { format: BACKUP_FORMAT, version: CURRENT_DB_VERSION, exportedAt: new Date().toISOString(), data };
}

export function validateBackup(raw: unknown): ValidationResult {
  if (!isRecord(raw)) return { ok: false, error: 'The file is not a valid backup (expected a JSON object).' };
  if (raw.format !== BACKUP_FORMAT) return { ok: false, error: 'This is not an OP Workspace backup file.' };
  if (typeof raw.version !== 'number') return { ok: false, error: 'Backup is missing its version number.' };
  if (raw.version > CURRENT_DB_VERSION)
    return { ok: false, error: `This backup is from a newer app version (v${raw.version}). Update the app first.` };
  if (!isRecord(raw.data)) return { ok: false, error: 'Backup has no data section.' };

  const data: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};

  for (const t of TABLE_NAMES) {
    const rows = raw.data[t];
    if (rows === undefined) {
      data[t] = [];
      counts[t] = 0;
      continue;
    }
    if (!Array.isArray(rows)) return { ok: false, error: `Table “${t}” is not a list.` };
    const seen = new Set<string>();
    for (let i = 0; i < rows.length; i++) {
      const row: unknown = rows[i];
      if (!isRecord(row)) return { ok: false, error: `${t} #${i + 1} is not a valid record.` };
      for (const field of REQUIRED[t]) {
        if (typeof row[field] !== 'string') return { ok: false, error: `${t} #${i + 1} is missing “${field}”.` };
      }
      const key = String(row[t === 'settings' ? 'key' : 'id']);
      if (seen.has(key)) return { ok: false, error: `${t} contains a duplicate id (${key}).` };
      seen.add(key);
    }
    if (t === 'projects') {
      for (const p of rows as Record<string, unknown>[]) {
        if (!Array.isArray(p.workflow)) return { ok: false, error: `Project ${String(p.code)} has no workflow list.` };
      }
    }
    data[t] = rows;
    counts[t] = rows.length;
  }

  // Referential integrity.
  const ids = (t: TableName): Set<string> => new Set((data[t] as Record<string, unknown>[]).map((r) => String(r.id)));
  const projectIds = ids('projects');
  const platformIds = ids('platforms');
  const opIds = ids('ops');
  for (const pl of data.platforms as Record<string, unknown>[])
    if (!projectIds.has(String(pl.projectId))) return { ok: false, error: `Platform ${String(pl.code)} refers to a missing project.` };
  for (const o of data.ops as Record<string, unknown>[]) {
    if (!projectIds.has(String(o.projectId))) return { ok: false, error: `OP “${String(o.title)}” refers to a missing project.` };
    if (!platformIds.has(String(o.platformId))) return { ok: false, error: `OP “${String(o.title)}” refers to a missing platform.` };
  }
  for (const t of ['reviews', 'comments', 'revisions'] as const)
    for (const r of data[t] as Record<string, unknown>[])
      if (!opIds.has(String(r.opId))) return { ok: false, error: `A record in “${t}” refers to a missing OP.` };

  return {
    ok: true,
    backup: { format: BACKUP_FORMAT, version: raw.version, exportedAt: String(raw.exportedAt ?? ''), data },
    counts,
  };
}

/** Replaces ALL local data with the backup contents, atomically. */
export async function restoreBackup(backup: BackupFile): Promise<void> {
  await db.transaction('rw', TABLE_NAMES.map((t) => db.table(t)), async () => {
    for (const t of TABLE_NAMES) {
      await db.table(t).clear();
      const rows = backup.data[t] ?? [];
      if (rows.length) await db.table(t).bulkAdd(rows);
    }
  });
}
