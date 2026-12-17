import { create } from 'zustand';
import { db } from '@/database/db';
import type { Note } from '@/types';
import { nowISO, uid } from '@/utils/date';

export type NoteInput = Omit<Note, 'id' | 'createdAt' | 'updatedAt' | 'isDemo'>;

interface NoteState {
  notes: Note[];
  loaded: boolean;
  load: () => Promise<void>;
  addNote: (data: NoteInput) => Promise<void>;
  updateNote: (id: string, patch: Partial<NoteInput>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
}

export const useNoteStore = create<NoteState>((set, get) => ({
  notes: [],
  loaded: false,
  load: async () => {
    const notes = await db.notes.toArray();
    set({ notes, loaded: true });
  },
  addNote: async (data) => {
    const now = nowISO();
    await db.notes.add({ ...data, id: uid(), createdAt: now, updatedAt: now });
    await get().load();
  },
  updateNote: async (id, patch) => {
    await db.notes.update(id, { ...patch, updatedAt: nowISO() });
    await get().load();
  },
  deleteNote: async (id) => {
    await db.notes.delete(id);
    await get().load();
  },
}));
