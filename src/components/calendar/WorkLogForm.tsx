import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { WorkLog } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { useCalendarStore } from '@/store/calendarStore';
import { toast } from '@/store/uiStore';
import { WORK_CATEGORIES } from '@/utils/constants';

const schema = z.object({
  date: z.string().min(1, 'Date is required'),
  projectId: z.string().min(1, 'Select a project'),
  platformId: z.string(),
  opId: z.string(),
  title: z.string().trim().min(1, 'Activity title is required').max(200),
  description: z.string().max(4000),
  category: z.string(),
  hours: z
    .string()
    .refine((v) => v === '' || (!Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 24), 'Enter 0–24 hours'),
  outcome: z.string().max(2000),
  followUp: z.string().max(2000),
  remarks: z.string().max(2000),
});
type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  date: '',
  projectId: '',
  platformId: '',
  opId: '',
  title: '',
  description: '',
  category: WORK_CATEGORIES[0],
  hours: '',
  outcome: '',
  followUp: '',
  remarks: '',
};

export function WorkLogForm({
  open,
  onClose,
  log,
  defaultDate,
  defaultProjectId,
}: {
  open: boolean;
  onClose: () => void;
  log?: WorkLog;
  defaultDate: string;
  defaultProjectId?: string;
}) {
  const projects = useProjectStore((s) => s.projects).filter((p) => p.status !== 'Archived');
  const allProjects = useProjectStore((s) => s.projects);
  const platforms = useProjectStore((s) => s.platforms);
  const ops = useOpStore((s) => s.ops);
  const addLog = useCalendarStore((s) => s.addLog);
  const updateLog = useCalendarStore((s) => s.updateLog);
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
  const platformId = watch('platformId');
  const opId = watch('opId');
  const platformOptions = platforms.filter((p) => p.projectId === projectId);
  const opOptions = ops.filter((o) => o.projectId === projectId && (!platformId || o.platformId === platformId));
  // Include an archived project if the entry being edited belongs to one.
  const projectOptions = log && !projects.some((p) => p.id === log.projectId) ? allProjects : projects;

  useEffect(() => {
    if (!open) return;
    if (log) {
      reset({
        date: log.date,
        projectId: log.projectId,
        platformId: log.platformId,
        opId: log.opId,
        title: log.title,
        description: log.description,
        category: log.category,
        hours: log.hours === null ? '' : String(log.hours),
        outcome: log.outcome,
        followUp: log.followUp,
        remarks: log.remarks,
      });
    } else {
      reset({ ...EMPTY, date: defaultDate, projectId: defaultProjectId ?? '' });
    }
  }, [open, log, defaultDate, defaultProjectId, reset]);

  const onSubmit = async (v: FormValues) => {
    const data = { ...v, hours: v.hours === '' ? null : Number(v.hours) };
    setSaving(true);
    try {
      if (log) {
        await updateLog(log.id, data);
        toast.success('Work log updated');
      } else {
        await addLog(data);
        toast.success('Work log added');
      }
      onClose();
    } catch (e) {
      toast.error(`Could not save work log: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title={log ? 'Edit work log' : 'New work log'} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Date" required error={errors.date?.message}>
          <Input type="date" {...register('date')} />
        </Field>
        <Field label="Time spent (hours, optional)" error={errors.hours?.message}>
          <Input inputMode="decimal" placeholder="e.g. 2.5" {...register('hours')} />
        </Field>
        <Field label="Project" required error={errors.projectId?.message}>
          <Select
            value={projectId}
            onChange={(e) => {
              setValue('projectId', e.target.value, { shouldValidate: true });
              setValue('platformId', '');
              setValue('opId', '');
            }}
          >
            <option value="">— Select project —</option>
            {projectOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} – {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Platform">
          <Select
            value={platformId}
            onChange={(e) => {
              setValue('platformId', e.target.value);
              setValue('opId', '');
            }}
            disabled={!projectId}
          >
            <option value="">— None —</option>
            {platformOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Related OP (optional)" className="sm:col-span-2">
          <Select value={opId} onChange={(e) => setValue('opId', e.target.value)} disabled={!projectId}>
            <option value="">— None —</option>
            {opOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Activity title" required error={errors.title?.message}>
          <Input {...register('title')} />
        </Field>
        <Field label="Work category">
          <Select {...register('category')}>
            {WORK_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Activity description" className="sm:col-span-2">
          <Textarea {...register('description')} />
        </Field>
        <Field label="Outcome / achievement">
          <Textarea {...register('outcome')} />
        </Field>
        <Field label="Follow-up action">
          <Textarea {...register('followUp')} />
        </Field>
        <Field label="Remarks" className="sm:col-span-2">
          <Input {...register('remarks')} />
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : log ? 'Save changes' : 'Add work log'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
