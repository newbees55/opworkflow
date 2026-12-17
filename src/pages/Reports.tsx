import { useEffect, useMemo, useState } from 'react';
import { Download, FileJson, FileText, Printer } from 'lucide-react';
import { format } from 'date-fns';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { useCalendarStore } from '@/store/calendarStore';
import { useTaskStore } from '@/store/taskStore';
import { toast } from '@/store/uiStore';
import { useProgressMap } from '@/hooks/useProgress';
import { buildReport, type ReportId } from '@/utils/reports';
import { downloadFile, toCSV } from '@/utils/download';
import { cn } from '@/utils/cn';

const TABS: { id: ReportId; label: string }[] = [
  { id: 'project', label: 'Project Progress' },
  { id: 'op', label: 'OP Tracking' },
  { id: 'comments', label: 'Outstanding Comments' },
  { id: 'monthly', label: 'Monthly Work Summary' },
];

export default function Reports() {
  const { projects, platforms } = useProjectStore();
  const { ops, reviews, comments, activity } = useOpStore();
  const logs = useCalendarStore((s) => s.logs);
  const loadLogs = useCalendarStore((s) => s.load);
  const tasks = useTaskStore((s) => s.tasks);
  const loadTasks = useTaskStore((s) => s.load);
  const progress = useProgressMap();

  const [reportId, setReportId] = useState<ReportId>('project');
  const [projectId, setProjectId] = useState('');
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'));

  useEffect(() => {
    Promise.all([loadLogs(), loadTasks()]).catch(() => toast.error('Could not load report data'));
  }, [loadLogs, loadTasks]);

  const report = useMemo(
    () =>
      buildReport(reportId, { projects, platforms, ops, reviews, comments, progress, logs, tasks, activity }, { projectId, month: month || format(new Date(), 'yyyy-MM') }),
    [reportId, projects, platforms, ops, reviews, comments, progress, logs, tasks, activity, projectId, month],
  );

  const baseName = `${report.title.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${format(new Date(), 'yyyyMMdd')}`;

  const exportCSV = () => {
    downloadFile(`${baseName}.csv`, toCSV(report.columns, report.rows), 'text/csv;charset=utf-8');
    toast.success('CSV exported');
  };
  const exportJSON = () => {
    downloadFile(`${baseName}.json`, JSON.stringify({ ...report, generatedAt: new Date().toISOString() }, null, 2), 'application/json');
    toast.success('JSON exported');
  };

  return (
    <>
      <PageHeader title="Reports" subtitle="Generate, export and print reports from your local data" />

      <div className="no-print mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setReportId(t.id)}
            className={cn(
              'rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
              reportId === t.id ? 'border-primary bg-primary/15 text-primary' : 'border-line text-muted hover:text-fg',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="no-print mb-5 grid gap-3 sm:grid-cols-[220px_200px_1fr]">
        <Select value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="Filter by project">
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} – {p.name}
            </option>
          ))}
        </Select>
        {reportId === 'monthly' ? (
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" />
        ) : (
          <span className="hidden sm:block" />
        )}
        <div className="flex flex-wrap justify-start gap-2 sm:justify-end">
          <Button variant="secondary" onClick={exportCSV}>
            <Download className="h-4 w-4" /> CSV
          </Button>
          <Button variant="secondary" onClick={exportJSON}>
            <FileJson className="h-4 w-4" /> JSON
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print / PDF
          </Button>
        </div>
      </div>

      <Card className="print-card">
        <CardContent className="flex flex-col gap-5">
          <div>
            <h2 className="text-lg font-semibold">{report.title}</h2>
            <p className="text-xs text-muted">Generated {format(new Date(), 'dd MMM yyyy, HH:mm')}</p>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {report.summary.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-elevated/60 p-3">
                <dt className="text-[11px] uppercase tracking-wide text-muted">{label}</dt>
                <dd className="mt-0.5 text-sm font-medium">{value}</dd>
              </div>
            ))}
          </dl>

          {report.rows.length === 0 ? (
            <p className="flex items-center gap-2 py-6 text-sm text-muted">
              <FileText className="h-4 w-4" /> No records for the selected filters.
            </p>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block print:block">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      {report.columns.map((c) => (
                        <th key={c} className="px-2 py-2 font-medium">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((row, i) => (
                      <tr key={i} className="border-b border-line/60 align-top">
                        {row.map((cell, j) => (
                          <td key={j} className="px-2 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-3 md:hidden print:hidden">
                {report.rows.map((row, i) => (
                  <div key={i} className="rounded-xl border border-line p-3">
                    {row.map((cell, j) => (
                      <div key={j} className="flex justify-between gap-3 py-0.5 text-xs">
                        <span className="shrink-0 text-muted">{report.columns[j]}</span>
                        <span className="text-right">{cell === '' ? '—' : cell}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  );
}
