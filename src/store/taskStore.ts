import { create } from 'zustand';
import { db } from '@/database/db';
import type { Task } from '@/types';
import { nowISO, uid } from '@/utils/date';

export type TaskInput = Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>;

interface TaskState {
  tasks: Task[];
  loaded: boolean;
  load: () => Promise<void>;
  addTask: (data: TaskInput) => Promise<void>;
  updateTask: (id: string, patch: Partial<TaskInput>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  loaded: false,
  load: async () => {
    const tasks = await db.tasks.toArray();
    set({ tasks, loaded: true });
  },
  addTask: async (data) => {
    const now = nowISO();
    await db.tasks.add({ ...data, id: uid(), createdAt: now, updatedAt: now });
    await get().load();
  },
  updateTask: async (id, patch) => {
    await db.tasks.update(id, { ...patch, updatedAt: nowISO() });
    await get().load();
  },
  deleteTask: async (id) => {
    await db.tasks.delete(id);
    await get().load();
  },
}));
