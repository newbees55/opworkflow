import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, KanbanSquare, List, ListChecks, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { PRIORITIES, TASK_STATUSES, type Priority, type Task, type TaskStatus } from '@/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/form';
import { EmptyState, SkeletonBlock } from '@/components/ui/feedback';
import { TaskForm } from '@/components/tasks/TaskForm';
import { useTaskStore } from '@/store/taskStore';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import { fmtDate, isOverdue } from '@/utils/date';

type StatusFilter = 'Open' | 'All' | TaskStatus;
type SortKey = 'due' | 'priority';
const PRIORITY_ORDER: Record<Priority, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
const isOpen = (t: Task): boolean => t.status !== 'Completed' && t.status !== 'Cancelled';

export default function Tasks() {
  const { tasks, loaded, load, addTask, updateTask, deleteTask } = useTaskStore();
  const projects = useProjectStore((s) => s.projects);
  const ops = useOpStore((s) => s.ops);

  const [view, setView] = useState<'list' | 'kanban'>('list');
  const [projectFilter, setProjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Open');
  const [sort, setSort] = useState<SortKey>('due');
  const [query, setQuery] = useState('');
  const [quick, setQuick] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | undefined>();

  useEffect(() => {
    load().catch(() => toast.error('Could not load tasks'));
  }, [load]);

  const base = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (projectFilter && t.projectId !== projectFilter) return false;
      return !q || `${t.title} ${t.description} ${t.remarks}`.toLowerCase().includes(q);
    });
  }, [tasks, projectFilter, query]);

  const sorter = (a: Task, b: Task): number => {
    const byDue = (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
    const byPri = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    return sort === 'due' ? byDue || byPri : byPri || byDue;
  };

  const listItems = useMemo(
    () =>
      base
        .filter((t) => (statusFilter === 'Open' ? isOpen(t) : statusFilter === 'All' ? true : t.status === statusFilter))
        .sort(sorter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, statusFilter, sort],
  );

  const context = (t: Task): string => {
    const p = projects.find((x) => x.id === t.projectId);
    const o = ops.find((x) => x.id === t.opId);
    const m = p?.workflow.find((x) => x.id === t.milestoneId);
    return [p?.code, o?.title, m?.name].filter(Boolean).join(' · ');
  };

  const onQuickAdd = async () => {
    const title = quick.trim();
    if (!title) return;
    try {
      await addTask({
        title,
        description: '',
        projectId: projectFilter,
        platformId: '',
        opId: '',
        milestoneId: '',
        priority: 'Medium',
        startDate: '',
        dueDate: '',
        status: 'To Do',
        remarks: '',
      });
      setQuick('');
      toast.success('Task added');
    } catch {
      toast.error('Could not add task');
    }
  };

  const onDelete = async (t: Task) => {
    const ok = await confirmAction({
      title: `Delete “${t.title}”?`,
      description: 'This task will be removed permanently.',
      confirmLabel: 'Delete task',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteTask(t.id);
      toast.success('Task deleted');
    } catch {
      toast.error('Could not delete task');
    }
  };

  const setStatus = (t: Task, status: TaskStatus) =>
    updateTask(t.id, { status }).catch(() => toast.error('Could not update task'));

  const TaskCard = ({ t, compact }: { t: Task; compact?: boolean }) => {
    const overdue = isOpen(t) && isOverdue(t.dueDate);
    const done = t.status === 'Completed';
    return (
      <Card
        className={cn('p-3', overdue && 'border-danger/50')}
        draggable={compact}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', t.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
      >
        <div className="flex items-start gap-2">
          {!compact && (
            <button
              onClick={() => setStatus(t, done ? 'To Do' : 'Completed')}
              className="mt-0.5 text-muted hover:text-success"
              aria-label={done ? 'Mark as to do' : 'Mark as completed'}
            >
              {done ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Circle className="h-5 w-5" />}
            </button>
          )}
          <div className="min-w-0 flex-1">
            <p className={cn('text-sm font-medium', (done || t.status === 'Cancelled') && 'text-muted line-through')}>{t.title}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <StatusBadge status={t.priority} />
              {!compact && <StatusBadge status={t.status} />}
              {overdue && <Badge tone="danger">Overdue</Badge>}
              {t.dueDate && <span className={cn('text-[11px]', overdue ? 'text-danger' : 'text-muted')}>Due {fmtDate(t.dueDate)}</span>}
            </div>
            {context(t) && <p className="mt-1 truncate text-[11px] text-muted">{context(t)}</p>}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1">
          {compact && (
            <Select
              value={t.status}
              onChange={(e) => setStatus(t, e.target.value as TaskStatus)}
              className="h-8 w-36 text-xs"
              aria-label={`Status of ${t.title}`}
            >
              {TASK_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          )}
          <Button
            size="icon"
            variant="ghost"
            className="ml-auto"
            aria-label="Edit task"
            onClick={() => {
              setEditing(t);
              setFormOpen(true);
            }}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" aria-label="Delete task" onClick={() => onDelete(t)}>
            <Trash2 className="h-4 w-4 text-danger" />
          </Button>
        </div>
      </Card>
    );
  };

  if (!loaded) return <SkeletonBlock className="h-64" />;

  return (
    <>
      <PageHeader
        title="Tasks"
        subtitle={`${tasks.filter(isOpen).length} open · ${tasks.filter((t) => isOpen(t) && isOverdue(t.dueDate)).length} overdue`}
        actions={
          <>
            <div className="flex rounded-xl border border-line p-0.5">
              <button
                onClick={() => setView('list')}
                className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium', view === 'list' ? 'bg-primary text-white' : 'text-muted')}
              >
                <List className="h-4 w-4" /> List
              </button>
              <button
                onClick={() => setView('kanban')}
                className={cn('flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium', view === 'kanban' ? 'bg-primary text-white' : 'text-muted')}
              >
                <KanbanSquare className="h-4 w-4" /> Board
              </button>
            </div>
            <Button
              onClick={() => {
                setEditing(undefined);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New task
            </Button>
          </>
        }
      />

      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onQuickAdd();
        }}
      >
        <Input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Quick add: type a task and press Enter" aria-label="Quick add task" />
        <Button type="submit" variant="secondary">
          Add
        </Button>
      </form>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search tasks" className="pl-9" />
        </div>
        <Select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} aria-label="Filter by project">
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          disabled={view === 'kanban'}
          aria-label="Filter by status"
        >
          <option value="Open">Open tasks</option>
          <option value="All">All statuses</option>
          {TASK_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort tasks">
          <option value="due">Sort: Due date</option>
          <option value="priority">Sort: Priority</option>
        </Select>
      </div>

      {view === 'list' ? (
        listItems.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="h-8 w-8" />}
            title={tasks.length === 0 ? 'No tasks yet' : 'No tasks match your filters'}
            description={tasks.length === 0 ? 'Use quick add above, or create a task linked to a project, OP and milestone.' : undefined}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {listItems.map((t) => (
              <TaskCard key={t.id} t={t} />
            ))}
          </div>
        )
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {TASK_STATUSES.map((status) => {
            const col = base.filter((t) => t.status === status).sort(sorter);
            return (
              <div
                key={status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain');
                  const t = tasks.find((x) => x.id === id);
                  if (t && t.status !== status) setStatus(t, status);
                }}
                className="flex min-h-[120px] flex-col gap-2 rounded-2xl border border-line bg-elevated/30 p-2"
              >
                <div className="flex items-center justify-between px-1 py-1">
                  <span className="text-xs font-semibold">{status}</span>
                  <span className="text-[11px] text-muted">{col.length}</span>
                </div>
                {col.map((t) => (
                  <TaskCard key={t.id} t={t} compact />
                ))}
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-3 hidden text-[11px] text-muted md:block">
        Board tip: drag a card to another column to change its status{view === 'kanban' ? '' : ' (switch to Board)'}.
        Priorities: {PRIORITIES.join(' / ')}.
      </p>

      <TaskForm open={formOpen} onClose={() => setFormOpen(false)} task={editing} defaultProjectId={projectFilter || undefined} />
    </>
  );
}
