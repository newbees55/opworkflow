import { create } from 'zustand';
import { db } from '@/database/db';
import type { Platform, Project, ProjectStatus } from '@/types';
import { nowISO, uid } from '@/utils/date';
import { useOpStore } from './opStore';

export type ProjectInput = Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>;
export type PlatformInput = Omit<Platform, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>;

interface ProjectState {
  projects: Project[];
  platforms: Platform[];
  loaded: boolean;
  load: () => Promise<void>;
  addProject: (data: ProjectInput) => Promise<Project>;
  updateProject: (id: string, patch: Partial<ProjectInput>) => Promise<void>;
  setProjectStatus: (id: string, status: ProjectStatus) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  addPlatform: (data: PlatformInput) => Promise<Platform>;
  updatePlatform: (id: string, patch: Partial<PlatformInput>) => Promise<void>;
  deletePlatform: (id: string) => Promise<void>;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  platforms: [],
  loaded: false,

  load: async () => {
    const [projects, platforms] = await Promise.all([db.projects.toArray(), db.platforms.toArray()]);
    projects.sort((a, b) => a.code.localeCompare(b.code));
    set({ projects, platforms, loaded: true });
  },

  addProject: async (data) => {
    const now = nowISO();
    const project: Project = { ...data, id: uid(), createdAt: now, updatedAt: now };
    await db.projects.add(project);
    await db.activity.add({
      id: uid(),
      projectId: project.id,
      kind: 'project',
      message: `Project ${project.code} created`,
      createdAt: now,
    });
    await get().load();
    await useOpStore.getState().load();
    return project;
  },

  updateProject: async (id, patch) => {
    await db.projects.update(id, { ...patch, updatedAt: nowISO() });
    await get().load();
  },

  setProjectStatus: async (id, status) => {
    await get().updateProject(id, { status });
    await db.activity.add({
      id: uid(),
      projectId: id,
      kind: 'project',
      message: `Project status set to ${status}`,
      createdAt: nowISO(),
    });
    await useOpStore.getState().load();
  },

  deleteProject: async (id) => {
    const opIds = (await db.ops.where('projectId').equals(id).toArray()).map((o) => o.id);
    await db.transaction(
      'rw',
      [db.projects, db.platforms, db.ops, db.reviews, db.comments, db.revisions, db.activity, db.workLogs, db.tasks, db.notes],
      async () => {
        await db.reviews.where('opId').anyOf(opIds).delete();
        await db.comments.where('opId').anyOf(opIds).delete();
        await db.revisions.where('opId').anyOf(opIds).delete();
        await db.activity.where('projectId').equals(id).delete();
        await db.ops.where('projectId').equals(id).delete();
        await db.platforms.where('projectId').equals(id).delete();
        await db.workLogs.where('projectId').equals(id).delete();
        await db.tasks.where('projectId').equals(id).delete();
        await db.notes.where('projectId').equals(id).delete();
        await db.projects.delete(id);
      },
    );
    await get().load();
    await useOpStore.getState().load();
  },

  addPlatform: async (data) => {
    const now = nowISO();
    const platform: Platform = { ...data, id: uid(), createdAt: now, updatedAt: now };
    await db.platforms.add(platform);
    await db.activity.add({
      id: uid(),
      projectId: data.projectId,
      kind: 'platform',
      message: `Platform ${platform.code} added`,
      createdAt: now,
    });
    await get().load();
    await useOpStore.getState().load();
    return platform;
  },

  updatePlatform: async (id, patch) => {
    await db.platforms.update(id, { ...patch, updatedAt: nowISO() });
    await get().load();
  },

  deletePlatform: async (id) => {
    const opIds = (await db.ops.where('platformId').equals(id).toArray()).map((o) => o.id);
    await db.transaction(
      'rw',
      [db.platforms, db.ops, db.reviews, db.comments, db.revisions, db.activity, db.workLogs, db.tasks],
      async () => {
        await db.reviews.where('opId').anyOf(opIds).delete();
        await db.comments.where('opId').anyOf(opIds).delete();
        await db.revisions.where('opId').anyOf(opIds).delete();
        await db.activity.where('opId').anyOf(opIds).delete();
        await db.ops.where('platformId').equals(id).delete();
        await db.workLogs.where('platformId').equals(id).delete();
        await db.tasks.where('platformId').equals(id).delete();
        await db.platforms.delete(id);
      },
    );
    await get().load();
    await useOpStore.getState().load();
  },
}));
