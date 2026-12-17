import { create } from 'zustand';
import { setDatePattern } from '@/utils/date';

export type Theme = 'dark' | 'light';

const THEME_KEY = 'opw-theme';
const SIDEBAR_KEY = 'opw-sidebar-collapsed';

function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export const DATE_FORMATS = ['dd MMM yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd'] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];
export const CALENDAR_VIEWS = ['month', 'week', 'day'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

function readPref<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
  } catch {
    return fallback;
  }
}

function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('light', theme === 'light');
}

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  danger?: boolean;
  /** If set, the user must type this exact text to enable the confirm button. */
  requireText?: string;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

interface UIState {
  theme: Theme;
  setTheme: (t: Theme) => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  dateFormat: DateFormat;
  setDateFormat: (f: DateFormat) => void;
  calendarView: CalendarView;
  setCalendarView: (v: CalendarView) => void;
  mobileNavOpen: boolean;
  setMobileNav: (open: boolean) => void;
  toasts: ToastItem[];
  pushToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: number) => void;
  confirmState: ConfirmState | null;
  askConfirm: (opts: ConfirmOptions) => Promise<boolean>;
  closeConfirm: (ok: boolean) => void;
}

let toastSeq = 0;

export const useUIStore = create<UIState>((set, get) => ({
  theme: readTheme(),
  setTheme: (theme) => {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
    applyTheme(theme);
    set({ theme });
  },
  sidebarCollapsed: (() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === '1';
    } catch {
      return false;
    }
  })(),
  toggleSidebar: () => {
    const next = !get().sidebarCollapsed;
    try {
      localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
    set({ sidebarCollapsed: next });
  },
  dateFormat: readPref('opw-date-format', DATE_FORMATS, 'dd MMM yyyy'),
  setDateFormat: (dateFormat) => {
    writePref('opw-date-format', dateFormat);
    setDatePattern(dateFormat);
    set({ dateFormat });
  },
  calendarView: readPref('opw-calendar-view', CALENDAR_VIEWS, 'month'),
  setCalendarView: (calendarView) => {
    writePref('opw-calendar-view', calendarView);
    set({ calendarView });
  },
  mobileNavOpen: false,
  setMobileNav: (mobileNavOpen) => set({ mobileNavOpen }),
  toasts: [],
  pushToast: (type, message) => {
    const id = ++toastSeq;
    set((s) => ({ toasts: [...s.toasts, { id, type, message }] }));
    setTimeout(() => get().dismissToast(id), 4000);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  confirmState: null,
  askConfirm: (opts) =>
    new Promise<boolean>((resolve) => {
      set({ confirmState: { ...opts, resolve } });
    }),
  closeConfirm: (ok) => {
    const cs = get().confirmState;
    if (cs) cs.resolve(ok);
    set({ confirmState: null });
  },
}));

applyTheme(useUIStore.getState().theme);
setDatePattern(useUIStore.getState().dateFormat);

export const toast = {
  success: (m: string) => useUIStore.getState().pushToast('success', m),
  error: (m: string) => useUIStore.getState().pushToast('error', m),
  info: (m: string) => useUIStore.getState().pushToast('info', m),
};

export const confirmAction = (opts: ConfirmOptions): Promise<boolean> => useUIStore.getState().askConfirm(opts);
