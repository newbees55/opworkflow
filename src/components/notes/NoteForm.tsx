import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Note } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Markdown } from './Markdown';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { useNoteStore } from '@/store/noteStore';
import { toast } from '@/store/uiStore';
import { NOTE_CATEGORIES } from '@/utils/constants';
import { cn } from '@/utils/cn';

const schema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  body: z.string().max(50000),
  category: z.string(),
  tags: z.string().max(300),
  pinned: z.boolean(),
  projectId: z.string(),
  opId: z.string(),
});
type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  title: '',
  body: '',
  category: NOTE_CATEGORIES[4],
  tags: '',
  pinned: false,
  projectId: '',
  opId: '',
};

const parseTags = (s: string): string[] =>
  [...new Set(s.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean))];

export function NoteForm({
  open,
  onClose,
  note,
}: {
  open: boolean;
  onClose: () => void;
  note?: Note;
}) {
  const projects = useProjectStore((s) => s.projects);
  const ops = useOpStore((s) => s.ops);
  const addNote = useNoteStore((s) => s.addNote);
  const updateNote = useNoteStore((s) => s.updateNote);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  const projectId = watch('projectId');
  const opId = watch('opId');
  const body = watch('body');
  const opOptions = ops.filter((o) => !projectId || o.projectId === projectId);

  useEffect(() => {
    if (!open) return;
    setPreview(false);
    if (note) {
      reset({
        title: note.title,
        body: note.body,
        category: note.category,
        tags: note.tags.join(', '),
        pinned: note.pinned,
        projectId: note.projectId,
        opId: note.opId,
      });
    } else reset(EMPTY);
  }, [open, note, reset]);

  const onSubmit = async (v: FormValues) => {
    const data = { ...v, tags: parseTags(v.tags) };
    setSaving(true);
    try {
      if (note) {
        await updateNote(note.id, data);
        toast.success('Note saved');
      } else {
        await addNote(data);
        toast.success('Note created');
      }
      onClose();
    } catch (e) {
      toast.error(`Could not save note: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title={note ? 'Edit note' : 'New note'} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Title" required error={errors.title?.message} className="sm:col-span-2">
          <Input {...register('title')} />
        </Field>
        <Field label="Category">
          <Select {...register('category')}>
            {NOTE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Tags" hint="Comma separated, e.g. firewater, vendor">
          <Input {...register('tags')} />
        </Field>
        <Field label="Linked project">
          <Select
            value={projectId}
            onChange={(e) => {
              setValue('projectId', e.target.value);
              setValue('opId', '');
            }}
          >
            <option value="">— None —</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} – {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Linked OP">
          <Select
            value={opId}
            onChange={(e) => {
              const id = e.target.value;
              setValue('opId', id);
              const op = ops.find((o) => o.id === id);
              if (op && !projectId) setValue('projectId', op.projectId);
            }}
          >
            <option value="">— None —</option>
            {opOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-muted">Note (Markdown supported)</span>
            <div className="flex rounded-lg border border-line p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPreview(false)}
                className={cn('rounded-md px-2.5 py-1', !preview ? 'bg-primary text-white' : 'text-muted')}
              >
                Write
              </button>
              <button
                type="button"
                onClick={() => setPreview(true)}
                className={cn('rounded-md px-2.5 py-1', preview ? 'bg-primary text-white' : 'text-muted')}
              >
                Preview
              </button>
            </div>
          </div>
          {preview ? (
            <div className="min-h-[200px] rounded-xl border border-line bg-elevated p-3">
              {body.trim() ? <Markdown source={body} /> : <p className="text-xs text-muted">Nothing to preview.</p>}
            </div>
          ) : (
            <Textarea {...register('body')} className="min-h-[200px] font-mono text-[13px]" placeholder="# Heading\n- bullet\n**bold**, *italic*, `code`" />
          )}
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" {...register('pinned')} className="h-4 w-4 accent-primary" />
          Pin this note to the top
        </label>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : note ? 'Save note' : 'Create note'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
