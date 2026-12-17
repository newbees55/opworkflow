import type Dexie from 'dexie';
import { SCHEMA_V1 } from './schema';

/**
 * Register every schema version here, oldest first.
 * To change the schema later, add `db.version(2).stores({...}).upgrade(tx => ...)`
 * and keep earlier versions in place so existing browsers migrate cleanly.
 */
export function applyMigrations(db: Dexie): void {
  db.version(1).stores(SCHEMA_V1);
}

export const CURRENT_DB_VERSION = 1;
