import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Pin, PinOff, Plus, Search, StickyNote, Trash2 } from 'lucide-react';
import type { Note } from '@/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/form';
import { EmptyState, SkeletonBlock } from '@/components/ui/feedback';
import { Markdown } from '@/components/notes/Markdown';
import { NoteForm } from '@/components/notes/NoteForm';
import { useNoteStore } from '@/store/noteStore';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast } from '@/store/uiStore';
import { NOTE_CATEGORIES, opPath } from '@/utils/constants';
import { fmtDate } from '@/utils/date';

export default function Notes() {
  const { notes, loaded, load, updateNote, deleteNote } = useNoteStore();
  const projects = useProjectStore((s) => s.projects);
  const ops = useOpStore((s) => s.ops);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [tag, setTag] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Note | undefined>();

  useEffect(() => {
    load().catch(() => toast.error('Could not load notes'));
  }, [load]);

  const allTags = useMemo(() => [...new Set(notes.flatMap((n) => n.tags))].sort(), [notes]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (category && n.category !== category) return false;
        if (tag && !n.tags.includes(tag)) return false;
        return !q || `${n.title} ${n.body} ${n.tags.join(' ')}`.toLowerCase().includes(q);
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, query, category, tag]);

  const onDelete = async (n: Note) => {
    const ok = await confirmAction({
      title: `Delete “${n.title}”?`,
      description: 'This note will be removed permanently.',
      confirmLabel: 'Delete note',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteNote(n.id);
      toast.success('Note deleted');
    } catch {
      toast.error('Could not delete note');
    }
  };

  if (!loaded) return <SkeletonBlock className="h-64" />;

  return (
    <>
      <PageHeader
        title="My Notes"
        subtitle={`${notes.length} note(s)`}
        actions={
          <Button
            onClick={() => {
              setEditing(undefined);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New note
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" className="pl-9" />
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {NOTE_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Filter by tag">
          <option value="">All tags</option>
          {allTags.map((t) => (
            <option key={t} value={t}>
              #{t}
            </option>
          ))}
        </Select>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<StickyNote className="h-8 w-8" />}
          title={notes.length === 0 ? 'No notes yet' : 'No notes match your filters'}
          description={notes.length === 0 ? 'Capture technical notes, meeting minutes and lessons learned. Markdown is supported.' : undefined}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((n) => {
            const project = projects.find((p) => p.id === n.projectId);
            const op = ops.find((o) => o.id === n.opId);
            return (
              <Card key={n.id} className="flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold">{n.title}</h3>
                  <button
                    onClick={() => updateNote(n.id, { pinned: !n.pinned }).catch(() => toast.error('Could not update note'))}
                    className={n.pinned ? 'text-warning' : 'text-muted hover:text-fg'}
                    aria-label={n.pinned ? 'Unpin note' : 'Pin note'}
                  >
                    {n.pinned ? <Pin className="h-4 w-4 fill-current" /> : <PinOff className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Badge tone="primary">{n.category}</Badge>
                  {n.tags.map((t) => (
                    <button key={t} onClick={() => setTag(t)}>
                      <Badge>#{t}</Badge>
                    </button>
                  ))}
                </div>
                <div className="mt-3 max-h-32 flex-1 overflow-hidden text-xs [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
                  <Markdown source={n.body || '_No content_'} />
                </div>
                {(project || op) && (
                  <p className="mt-3 truncate text-[11px] text-muted">
                    {project && <Link to={`/projects/${project.id}`} className="text-primary hover:underline">{project.code}</Link>}
                    {project && op && ' · '}
                    {op && <Link to={opPath(op)} className="text-primary hover:underline">{op.title}</Link>}
                  </p>
                )}
                <div className="mt-3 flex items-center gap-1 border-t border-line pt-3">
                  <span className="text-[11px] text-muted">Updated {fmtDate(n.updatedAt)}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="ml-auto"
                    aria-label="Edit note"
                    onClick={() => {
                      setEditing(n);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Delete note" onClick={() => onDelete(n)}>
                    <Trash2 className="h-4 w-4 text-danger" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <NoteForm open={formOpen} onClose={() => setFormOpen(false)} note={editing} />
    </>
  );
}
