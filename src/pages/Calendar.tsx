import { useEffect, useMemo, useState } from 'react';
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { CALENDAR_VIEWS, type CalendarView } from '@/store/uiStore';
import type { WorkLog } from '@/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { SkeletonBlock } from '@/components/ui/feedback';
import { WorkLogForm } from '@/components/calendar/WorkLogForm';
import { useCalendarStore } from '@/store/calendarStore';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast, useUIStore } from '@/store/uiStore';
import { projectColor } from '@/utils/constants';
import { cn } from '@/utils/cn';
import { fmtDate, todayStr } from '@/utils/date';

const WEEK = { weekStartsOn: 1 as const };
const KEY = 'yyyy-MM-dd';

export default function Calendar() {
  const { logs, loaded, load, deleteLog } = useCalendarStore();
  const projects = useProjectStore((s) => s.projects);
  const platforms = useProjectStore((s) => s.platforms);
  const ops = useOpStore((s) => s.ops);
  const defaultView = useUIStore((s) => s.calendarView);

  const [view, setView] = useState<CalendarView>(defaultView);
  const [cursor, setCursor] = useState<Date>(new Date());
  const [selected, setSelected] = useState<string>(todayStr());
  const [projectFilter, setProjectFilter] = useState('');
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkLog | undefined>();
  const [formDate, setFormDate] = useState(todayStr());

  useEffect(() => {
    load().catch(() => toast.error('Could not load work logs'));
  }, [load]);

  const colorOf = (projectId: string): string => {
    const i = projects.findIndex((p) => p.id === projectId);
    return projectColor(i < 0 ? 0 : i);
  };

  const filtered = useMemo(
    () => logs.filter((l) => !projectFilter || l.projectId === projectFilter),
    [logs, projectFilter],
  );

  const byDate = useMemo(() => {
    const m = new Map<string, WorkLog[]>();
    for (const l of filtered) {
      const arr = m.get(l.date);
      if (arr) arr.push(l);
      else m.set(l.date, [l]);
    }
    return m;
  }, [filtered]);

  const q = query.trim().toLowerCase();
  const results = useMemo(
    () =>
      q
        ? filtered
            .filter((l) => `${l.title} ${l.description} ${l.outcome} ${l.followUp} ${l.remarks}`.toLowerCase().includes(q))
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [filtered, q],
  );

  const openNew = (date: string) => {
    setEditing(undefined);
    setFormDate(date);
    setFormOpen(true);
  };
  const openEdit = (l: WorkLog) => {
    setEditing(l);
    setFormDate(l.date);
    setFormOpen(true);
  };
  const onDelete = async (l: WorkLog) => {
    const ok = await confirmAction({
      title: `Delete “${l.title}”?`,
      description: 'This work log entry will be removed permanently.',
      confirmLabel: 'Delete entry',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteLog(l.id);
      toast.success('Work log deleted');
    } catch {
      toast.error('Could not delete work log');
    }
  };

  const step = (dir: 1 | -1) => {
    if (view === 'month') setCursor((c) => addMonths(c, dir));
    else if (view === 'week') setCursor((c) => addWeeks(c, dir));
    else {
      const next = addDays(cursor, dir);
      setCursor(next);
      setSelected(format(next, KEY));
    }
  };

  const heading =
    view === 'month'
      ? format(cursor, 'MMMM yyyy')
      : view === 'week'
        ? `${format(startOfWeek(cursor, WEEK), 'dd MMM')} – ${format(endOfWeek(cursor, WEEK), 'dd MMM yyyy')}`
        : format(cursor, 'EEEE, dd MMM yyyy');

  const monthDays = eachDayOfInterval({
    start: startOfWeek(startOfMonth(cursor), WEEK),
    end: endOfWeek(endOfMonth(cursor), WEEK),
  });
  const weekDays = eachDayOfInterval({ start: startOfWeek(cursor, WEEK), end: endOfWeek(cursor, WEEK) });
  const today = todayStr();

  const entryLine = (l: WorkLog) => {
    const op = ops.find((o) => o.id === l.opId);
    const pl = platforms.find((p) => p.id === l.platformId);
    const pr = projects.find((p) => p.id === l.projectId);
    return { op, pl, pr };
  };

  const LogCard = ({ l, showDate }: { l: WorkLog; showDate?: boolean }) => {
    const { op, pl, pr } = entryLine(l);
    return (
      <div className="flex gap-3 rounded-xl border border-line bg-card p-3" style={{ borderLeft: `4px solid ${colorOf(l.projectId)}` }}>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{l.title}</p>
          <p className="mt-0.5 text-xs text-muted">
            {showDate && <>{fmtDate(l.date)} · </>}
            {pr?.code ?? 'Unknown project'}
            {pl && ` · ${pl.name}`}
            {op && ` · ${op.title}`}
            {` · ${l.category}`}
            {l.hours !== null && ` · ${l.hours} h`}
          </p>
          {l.description && <p className="mt-1.5 whitespace-pre-wrap text-xs">{l.description}</p>}
          {l.outcome && (
            <p className="mt-1.5 text-xs">
              <span className="text-muted">Outcome: </span>
              {l.outcome}
            </p>
          )}
          {l.followUp && (
            <p className="mt-1 text-xs">
              <span className="text-muted">Follow-up: </span>
              {l.followUp}
            </p>
          )}
          {l.remarks && <p className="mt-1 text-[11px] text-muted">Remarks: {l.remarks}</p>}
        </div>
        <div className="flex shrink-0 flex-col">
          <Button size="icon" variant="ghost" aria-label="Edit entry" onClick={() => openEdit(l)}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" aria-label="Delete entry" onClick={() => onDelete(l)}>
            <Trash2 className="h-4 w-4 text-danger" />
          </Button>
        </div>
      </div>
    );
  };

  const DayPanel = ({ date }: { date: string }) => {
    const entries = byDate.get(date) ?? [];
    const hours = entries.reduce((s, l) => s + (l.hours ?? 0), 0);
    const projectCodes = [...new Set(entries.map((l) => projects.find((p) => p.id === l.projectId)?.code).filter(Boolean))];
    return (
      <Card className="mt-4">
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">{format(parseISO(date), 'EEEE, dd MMM yyyy')}</h3>
              <p className="text-xs text-muted">
                {entries.length} entr{entries.length === 1 ? 'y' : 'ies'} · {Math.round(hours * 10) / 10} h
                {projectCodes.length > 0 && ` · ${projectCodes.join(', ')}`}
              </p>
            </div>
            <Button size="sm" onClick={() => openNew(date)}>
              <Plus className="h-4 w-4" /> Add work log
            </Button>
          </div>
          {entries.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted">No work recorded for this day.</p>
          ) : (
            entries.map((l) => <LogCard key={l.id} l={l} />)
          )}
        </CardContent>
      </Card>
    );
  };

  if (!loaded) return <SkeletonBlock className="h-96" />;

  return (
    <>
      <PageHeader
        title="Calendar"
        subtitle="Daily work log"
        actions={
          <Button onClick={() => openNew(selected)} className="hidden md:inline-flex">
            <Plus className="h-4 w-4" /> New work log
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search previous work logs" className="pl-9" />
        </div>
        <Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} aria-label="Filter by project">
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code}
            </option>
          ))}
        </Select>
      </div>

      {q ? (
        <Card>
          <CardContent className="flex flex-col gap-3">
            <p className="text-xs text-muted">
              {results.length} result(s) for “{query}”
            </p>
            {results.map((l) => (
              <LogCard key={l.id} l={l} showDate />
            ))}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Button size="icon" variant="outline" aria-label="Previous" onClick={() => step(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="outline" aria-label="Next" onClick={() => step(1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCursor(new Date());
                setSelected(todayStr());
              }}
            >
              Today
            </Button>
            <h2 className="mx-2 text-sm font-semibold sm:text-base">{heading}</h2>
            <div className="ml-auto flex rounded-xl border border-line p-0.5">
              {CALENDAR_VIEWS.map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-medium capitalize',
                    view === v ? 'bg-primary text-white' : 'text-muted hover:text-fg',
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {view === 'month' && (
            <>
              <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-line bg-line">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="bg-elevated py-2 text-center text-[11px] font-medium text-muted">
                    {d}
                  </div>
                ))}
                {monthDays.map((day) => {
                  const key = format(day, KEY);
                  const entries = byDate.get(key) ?? [];
                  const inMonth = isSameMonth(day, cursor);
                  return (
                    <button
                      key={key}
                      onClick={() => {
                        setSelected(key);
                        setCursor(day);
                      }}
                      className={cn(
                        'flex min-h-[58px] flex-col items-stretch gap-1 bg-card p-1.5 text-left transition-colors hover:bg-elevated sm:min-h-[96px]',
                        !inMonth && 'opacity-40',
                        selected === key && 'ring-2 ring-inset ring-primary',
                      )}
                      aria-label={`${format(day, 'dd MMM yyyy')}, ${entries.length} entries`}
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-xs',
                          key === today && 'bg-primary font-semibold text-white',
                        )}
                      >
                        {format(day, 'd')}
                      </span>
                      <span className="flex flex-wrap gap-0.5 sm:hidden">
                        {entries.slice(0, 4).map((l) => (
                          <span key={l.id} className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colorOf(l.projectId) }} />
                        ))}
                      </span>
                      <span className="hidden flex-col gap-0.5 sm:flex">
                        {entries.slice(0, 2).map((l) => (
                          <span
                            key={l.id}
                            className="truncate rounded px-1 py-0.5 text-[10px]"
                            style={{ backgroundColor: `${colorOf(l.projectId)}33`, color: colorOf(l.projectId) }}
                          >
                            {l.title}
                          </span>
                        ))}
                        {entries.length > 2 && <span className="text-[10px] text-muted">+{entries.length - 2} more</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
              <DayPanel date={selected} />
            </>
          )}

          {view === 'week' && (
            <div className="grid gap-3 lg:grid-cols-7">
              {weekDays.map((day) => {
                const key = format(day, KEY);
                const entries = byDate.get(key) ?? [];
                return (
                  <Card key={key} className={cn('p-3', key === today && 'border-primary/60')}>
                    <div className="mb-2 flex items-center justify-between">
                      <div>
                        <p className="text-[11px] text-muted">{format(day, 'EEE')}</p>
                        <p className="text-sm font-semibold">{format(day, 'dd MMM')}</p>
                      </div>
                      <Button size="icon" variant="ghost" aria-label={`Add log on ${key}`} onClick={() => openNew(key)}>
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {entries.length === 0 && <p className="text-[11px] text-muted">No entries</p>}
                      {entries.map((l) => (
                        <button
                          key={l.id}
                          onClick={() => openEdit(l)}
                          className="rounded-lg px-2 py-1.5 text-left text-xs hover:opacity-80"
                          style={{ backgroundColor: `${colorOf(l.projectId)}26`, borderLeft: `3px solid ${colorOf(l.projectId)}` }}
                        >
                          <span className="block truncate font-medium">{l.title}</span>
                          {l.hours !== null && <span className="text-[10px] text-muted">{l.hours} h</span>}
                        </button>
                      ))}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {view === 'day' && <DayPanel date={format(cursor, KEY)} />}
        </>
      )}

      {projects.length === 0 && (
        <p className="mt-4 flex items-center gap-2 text-xs text-muted">
          <CalendarDays className="h-4 w-4" /> Create a project first — every work log belongs to a project.
        </p>
      )}

      <button
        onClick={() => openNew(selected)}
        className="fixed bottom-4 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-card md:hidden"
        aria-label="Quick add work log"
      >
        <Plus className="h-6 w-6" />
      </button>

      <WorkLogForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        log={editing}
        defaultDate={formDate}
        defaultProjectId={projectFilter || undefined}
      />
    </>
  );
}
