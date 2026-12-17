import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronRight, Menu, Moon, Sun } from 'lucide-react';
import { db } from '@/database/db';
import { useUIStore } from '@/store/uiStore';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { isOverdue } from '@/utils/date';
import { GlobalSearch } from './GlobalSearch';

const STATIC_LABELS: Record<string, string> = {
  projects: 'Projects',
  calendar: 'Calendar',
  tasks: 'Tasks',
  notes: 'My Notes',
  reports: 'Reports',
  settings: 'Settings',
};

function useBreadcrumbs() {
  const { pathname } = useLocation();
  const projects = useProjectStore((s) => s.projects);
  const platforms = useProjectStore((s) => s.platforms);
  const ops = useOpStore((s) => s.ops);

  return useMemo(() => {
    const parts = pathname.split('/').filter(Boolean);
    const crumbs: { label: string; to: string }[] = [{ label: 'Home', to: '/' }];
    if (parts.length === 0) return [{ label: 'Dashboard', to: '/' }];
    if (parts[0] !== 'projects') {
      crumbs.push({ label: STATIC_LABELS[parts[0]] ?? parts[0], to: `/${parts[0]}` });
      return crumbs;
    }
    crumbs.push({ label: 'Projects', to: '/projects' });
    if (parts[1]) {
      const p = projects.find((x) => x.id === parts[1]);
      crumbs.push({ label: p ? p.code : 'Project', to: `/projects/${parts[1]}` });
    }
    if (parts[2] === 'platforms' && parts[3]) {
      const pl = platforms.find((x) => x.id === parts[3]);
      crumbs.push({ label: pl ? pl.name : 'Platform', to: `/projects/${parts[1]}/platforms/${parts[3]}` });
    }
    if (parts[4] === 'ops' && parts[5]) {
      const op = ops.find((x) => x.id === parts[5]);
      crumbs.push({ label: op ? op.title : 'OP', to: pathname });
    }
    return crumbs;
  }, [pathname, projects, platforms, ops]);
}

function useReminderCount(): number {
  const comments = useOpStore((s) => s.comments);
  const { pathname } = useLocation();
  const [overdueTasks, setOverdueTasks] = useState(0);

  useEffect(() => {
    db.tasks
      .filter((t) => t.status !== 'Completed' && t.status !== 'Cancelled' && isOverdue(t.dueDate))
      .count()
      .then(setOverdueTasks)
      .catch(() => setOverdueTasks(0));
  }, [pathname]);

  const overdueComments = comments.filter((c) => c.status !== 'Closed' && isOverdue(c.dueDate)).length;
  return overdueTasks + overdueComments;
}

export function Topbar() {
  const navigate = useNavigate();
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const setMobile = useUIStore((s) => s.setMobileNav);
  const crumbs = useBreadcrumbs();
  const reminders = useReminderCount();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
      <div className="flex h-16 items-center gap-3 px-3 sm:px-6">
        <button
          className="rounded-lg p-2 text-muted hover:bg-elevated md:hidden"
          onClick={() => setMobile(true)}
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <GlobalSearch />
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-lg p-2 text-muted hover:bg-elevated hover:text-fg"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <button
            onClick={() => navigate('/tasks')}
            className="relative rounded-lg p-2 text-muted hover:bg-elevated hover:text-fg"
            aria-label={`${reminders} overdue reminders`}
            title={reminders ? `${reminders} overdue item(s)` : 'No overdue items'}
          >
            <Bell className="h-5 w-5" />
            {reminders > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
                {reminders}
              </span>
            )}
          </button>
          <div className="ml-2 hidden items-center gap-2 border-l border-line pl-3 sm:flex">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary/20 text-xs font-semibold text-secondary">
              ME
            </div>
            <div className="leading-tight">
              <p className="text-xs font-medium">Personal Workspace</p>
              <p className="text-[10px] text-muted">Local device</p>
            </div>
          </div>
        </div>
      </div>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 overflow-x-auto px-3 pb-2 text-xs text-muted sm:px-6">
        {crumbs.map((c, i) => (
          <span key={`${c.to}-${i}`} className="flex shrink-0 items-center gap-1">
            {i > 0 && <ChevronRight className="h-3 w-3" />}
            {i === crumbs.length - 1 ? (
              <span className="max-w-[200px] truncate text-fg">{c.label}</span>
            ) : (
              <Link to={c.to} className="hover:text-fg">
                {c.label}
              </Link>
            )}
          </span>
        ))}
      </nav>
    </header>
  );
}
