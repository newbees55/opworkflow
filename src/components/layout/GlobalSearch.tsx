import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, FolderKanban, Layers, ListChecks, MessageSquare, Search, StickyNote } from 'lucide-react';
import { db } from '@/database/db';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { opPath } from '@/utils/constants';
import { cn } from '@/utils/cn';

interface Result {
  key: string;
  label: string;
  sub: string;
  kind: 'Project' | 'Platform' | 'OP' | 'Task' | 'Note' | 'Comment';
  to: string;
}

const KIND_ICON = {
  Project: FolderKanban,
  Platform: Layers,
  OP: FileText,
  Task: ListChecks,
  Note: StickyNote,
  Comment: MessageSquare,
} as const;

export function GlobalSearch() {
  const navigate = useNavigate();
  const projects = useProjectStore((s) => s.projects);
  const platforms = useProjectStore((s) => s.platforms);
  const ops = useOpStore((s) => s.ops);
  const comments = useOpStore((s) => s.comments);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [extra, setExtra] = useState<Result[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const q = query.trim().toLowerCase();

  // Tasks and notes live outside the in-memory stores; query IndexedDB directly.
  useEffect(() => {
    let cancelled = false;
    if (!q) {
      setExtra([]);
      return;
    }
    (async () => {
      const [tasks, notes] = await Promise.all([
        db.tasks.filter((t) => t.title.toLowerCase().includes(q)).limit(5).toArray(),
        db.notes
          .filter((n) => n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
          .limit(5)
          .toArray(),
      ]);
      if (cancelled) return;
      setExtra([
        ...tasks.map<Result>((t) => ({ key: `t-${t.id}`, label: t.title, sub: `Task · ${t.status}`, kind: 'Task', to: '/tasks' })),
        ...notes.map<Result>((n) => ({ key: `n-${n.id}`, label: n.title, sub: `Note · ${n.category}`, kind: 'Note', to: '/notes' })),
      ]);
    })();
    return () => {
      cancelled = true;
    };
  }, [q]);

  const results = useMemo<Result[]>(() => {
    if (!q) return [];
    const out: Result[] = [];
    for (const p of projects) {
      if (`${p.code} ${p.name} ${p.client}`.toLowerCase().includes(q))
        out.push({ key: `p-${p.id}`, label: `${p.code} – ${p.name}`, sub: `Project · ${p.status}`, kind: 'Project', to: `/projects/${p.id}` });
    }
    for (const pl of platforms) {
      if (`${pl.code} ${pl.name}`.toLowerCase().includes(q))
        out.push({
          key: `pl-${pl.id}`,
          label: `${pl.name} (${pl.code})`,
          sub: `Platform · ${projects.find((p) => p.id === pl.projectId)?.code ?? ''}`,
          kind: 'Platform',
          to: `/projects/${pl.projectId}/platforms/${pl.id}`,
        });
    }
    for (const op of ops) {
      if (`${op.title} ${op.documentNumber}`.toLowerCase().includes(q))
        out.push({
          key: `o-${op.id}`,
          label: op.title,
          sub: `OP · ${op.documentNumber || 'no document no.'}`,
          kind: 'OP',
          to: opPath(op),
        });
    }
    for (const c of comments) {
      if (`${c.reference} ${c.description}`.toLowerCase().includes(q)) {
        const op = ops.find((o) => o.id === c.opId);
        out.push({
          key: `c-${c.id}`,
          label: `${c.reference}: ${c.description.slice(0, 60)}`,
          sub: `Comment · ${c.status}`,
          kind: 'Comment',
          to: op ? opPath(op) : '/projects',
        });
      }
    }
    return [...out, ...extra].slice(0, 12);
  }, [q, projects, platforms, ops, comments, extra]);

  useEffect(() => setActive(0), [q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, []);

  const go = (r: Result) => {
    navigate(r.to);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={boxRef} className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search projects, OPs, tasks, notes…  (Ctrl+K)"
        className="h-10 w-full rounded-xl border border-line bg-elevated pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        aria-label="Global search"
      />
      {open && q && (
        <div className="absolute left-0 right-0 top-12 z-40 max-h-96 overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-card">
          {results.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-muted">No results for “{query}”</p>
          ) : (
            results.map((r, i) => {
              const Icon = KIND_ICON[r.kind];
              return (
                <button
                  key={r.key}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(r)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left',
                    i === active ? 'bg-elevated' : 'hover:bg-elevated/60',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{r.label}</span>
                    <span className="block truncate text-[11px] text-muted">{r.sub}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
