import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { Database, Download, Moon, Sparkles, Sun, Trash2, Upload } from 'lucide-react';
import { db, TABLE_NAMES } from '@/database/db';
import { CURRENT_DB_VERSION } from '@/database/migrations';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Select } from '@/components/ui/form';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import {
  CALENDAR_VIEWS,
  DATE_FORMATS,
  confirmAction,
  toast,
  useUIStore,
  type CalendarView,
  type DateFormat,
} from '@/store/uiStore';
import { hasDemoData, loadDemoData, removeDemoData } from '@/utils/demoData';
import { buildBackup, restoreBackup, validateBackup } from '@/utils/backup';
import { downloadFile } from '@/utils/download';

export default function Settings() {
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const dateFormat = useUIStore((s) => s.dateFormat);
  const setDateFormat = useUIStore((s) => s.setDateFormat);
  const calendarView = useUIStore((s) => s.calendarView);
  const setCalendarView = useUIStore((s) => s.setCalendarView);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    const entries = await Promise.all(TABLE_NAMES.map(async (t) => [t, await db.table(t).count()] as const));
    setCounts(Object.fromEntries(entries));
    setDemo(await hasDemoData());
  };
  const reloadStores = () => Promise.all([useProjectStore.getState().load(), useOpStore.getState().load()]);

  useEffect(() => {
    refresh().catch(() => toast.error('Could not read database information'));
  }, []);

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      await reloadStores();
      await refresh();
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  const exportBackup = async () => {
    try {
      const backup = await buildBackup();
      downloadFile(`op-workspace-backup-${format(new Date(), 'yyyyMMdd-HHmm')}.json`, JSON.stringify(backup, null, 2), 'application/json');
      toast.success('Backup downloaded');
    } catch (e) {
      toast.error(`Export failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
  };

  const onPickFile = async (file: File | undefined) => {
    if (!file) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(await file.text());
    } catch {
      toast.error('That file is not valid JSON.');
      return;
    }
    const result = validateBackup(parsed);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    const c = result.counts;
    const ok = await confirmAction({
      title: 'Replace all current data?',
      description: `This backup (${result.backup.exportedAt.slice(0, 10) || 'undated'}) contains ${c.projects} project(s), ${c.platforms} platform(s), ${c.ops} OP(s), ${c.tasks} task(s), ${c.notes} note(s) and ${c.workLogs} work log(s). Everything currently stored on this device will be replaced.`,
      confirmLabel: 'Replace with backup',
      danger: true,
    });
    if (!ok) return;
    await run(() => restoreBackup(result.backup), 'Backup restored');
  };

  const clearAll = async () => {
    const ok = await confirmAction({
      title: 'Delete ALL data?',
      description: 'Every project, OP, review, task, note and log on this device will be permanently erased. Export a backup first if unsure.',
      confirmLabel: 'Delete everything',
      danger: true,
      requireText: 'DELETE',
    });
    if (!ok) return;
    await run(async () => {
      await db.transaction('rw', TABLE_NAMES.map((t) => db.table(t)), async () => {
        for (const t of TABLE_NAMES) await db.table(t).clear();
      });
    }, 'All data deleted');
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Appearance, backup and local database" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex gap-2">
              <Button variant={theme === 'dark' ? 'default' : 'outline'} onClick={() => setTheme('dark')}>
                <Moon className="h-4 w-4" /> Dark
              </Button>
              <Button variant={theme === 'light' ? 'default' : 'outline'} onClick={() => setTheme('light')}>
                <Sun className="h-4 w-4" /> Light
              </Button>
            </div>
            <Field label="Date format">
              <Select value={dateFormat} onChange={(e) => setDateFormat(e.target.value as DateFormat)}>
                {DATE_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f} — {format(new Date(), f)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Default calendar view">
              <Select value={calendarView} onChange={(e) => setCalendarView(e.target.value as CalendarView)}>
                {CALENDAR_VIEWS.map((v) => (
                  <option key={v} value={v} className="capitalize">
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Backup and restore</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-xs text-muted">
              Export everything to a JSON file you can keep or move to another device. Importing is checked before anything is
              overwritten, and asks for confirmation first.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={exportBackup}>
                <Download className="h-4 w-4" /> Export backup
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4" /> Import backup
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void onPickFile(f);
                }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Demo data</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p className="text-xs text-muted">Fictional records flagged “DEMO”. Removing them never touches data you entered yourself.</p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy || demo} onClick={() => run(loadDemoData, 'Demo data loaded')}>
                <Sparkles className="h-4 w-4" /> Load demo data
              </Button>
              <Button
                variant="outline"
                disabled={busy || !demo}
                onClick={async () => {
                  const ok = await confirmAction({
                    title: 'Remove demo data?',
                    description: 'Only records flagged as demo are removed.',
                    confirmLabel: 'Remove demo data',
                    danger: true,
                  });
                  if (ok) await run(removeDemoData, 'Demo data removed');
                }}
              >
                <Trash2 className="h-4 w-4" /> Remove demo data
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Reset application data</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-xs text-muted">Permanently deletes everything stored by this app on this device.</p>
            <div>
              <Button variant="danger" disabled={busy} onClick={clearAll}>
                <Trash2 className="h-4 w-4" /> Clear all data
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Database information</CardTitle>
            <Database className="h-4 w-4 text-muted" />
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              Your data is stored only in this browser on this device (IndexedDB). It is <strong>not</strong> synced between your
              PC and phone, and clearing site data will erase it. Use Export / Import backup to move data between devices.
              Do not store confidential company documents or credentials here.
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div className="rounded-lg bg-elevated p-3">
                <p className="text-muted">Schema version</p>
                <p className="text-sm font-semibold">v{CURRENT_DB_VERSION}</p>
              </div>
              {TABLE_NAMES.filter((t) => t !== 'settings').map((t) => (
                <div key={t} className="rounded-lg bg-elevated p-3">
                  <p className="text-muted">{t}</p>
                  <p className="text-sm font-semibold">{counts[t] ?? 0}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
