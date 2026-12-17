import { create } from 'zustand';
import { db } from '@/database/db';
import type { WorkLog } from '@/types';
import { nowISO, uid } from '@/utils/date';

export type WorkLogInput = Omit<WorkLog, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>;

interface CalendarState {
  logs: WorkLog[];
  loaded: boolean;
  load: () => Promise<void>;
  addLog: (data: WorkLogInput) => Promise<void>;
  updateLog: (id: string, patch: Partial<WorkLogInput>) => Promise<void>;
  deleteLog: (id: string) => Promise<void>;
}

export const useCalendarStore = create<CalendarState>((set, get) => ({
  logs: [],
  loaded: false,
  load: async () => {
    const logs = await db.workLogs.toArray();
    set({ logs, loaded: true });
  },
  addLog: async (data) => {
    const now = nowISO();
    await db.workLogs.add({ ...data, id: uid(), createdAt: now, updatedAt: now });
    await get().load();
  },
  updateLog: async (id, patch) => {
    await db.workLogs.update(id, { ...patch, updatedAt: nowISO() });
    await get().load();
  },
  deleteLog: async (id) => {
    await db.workLogs.delete(id);
    await get().load();
  },
}));
