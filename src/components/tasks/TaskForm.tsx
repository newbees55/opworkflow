import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PRIORITIES, TASK_STATUSES, type Task } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { useTaskStore } from '@/store/taskStore';
import { toast } from '@/store/uiStore';

const schema = z
  .object({
    title: z.string().trim().min(1, 'Task title is required').max(200),
    description: z.string().max(4000),
    projectId: z.string(),
    platformId: z.string(),
    opId: z.string(),
    milestoneId: z.string(),
    priority: z.enum(PRIORITIES),
    startDate: z.string(),
    dueDate: z.string(),
    status: z.enum(TASK_STATUSES),
    remarks: z.string().max(2000),
  })
  .refine((v) => !v.startDate || !v.dueDate || v.dueDate >= v.startDate, {
    path: ['dueDate'],
    message: 'Due date cannot be before start date',
  });
type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  title: '',
  description: '',
  projectId: '',
  platformId: '',
  opId: '',
  milestoneId: '',
  priority: 'Medium',
  startDate: '',
  dueDate: '',
  status: 'To Do',
  remarks: '',
};

export function TaskForm({
  open,
  onClose,
  task,
  defaultProjectId,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task;
  defaultProjectId?: string;
}) {
  const projects = useProjectStore((s) => s.projects);
  const platforms = useProjectStore((s) => s.platforms);
  const ops = useOpStore((s) => s.ops);
  const addTask = useTaskStore((s) => s.addTask);
  const updateTask = useTaskStore((s) => s.updateTask);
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
  const milestoneId = watch('milestoneId');
  const project = projects.find((p) => p.id === projectId);
  const platformOptions = platforms.filter((p) => p.projectId === projectId);
  const opOptions = ops.filter((o) => o.projectId === projectId && (!platformId || o.platformId === platformId));

  useEffect(() => {
    if (!open) return;
    if (task) {
      reset({
        title: task.title,
        description: task.description,
        projectId: task.projectId,
        platformId: task.platformId,
        opId: task.opId,
        milestoneId: task.milestoneId,
        priority: task.priority,
        startDate: task.startDate,
        dueDate: task.dueDate,
        status: task.status,
        remarks: task.remarks,
      });
    } else {
      reset({ ...EMPTY, projectId: defaultProjectId ?? '' });
    }
  }, [open, task, defaultProjectId, reset]);

  const onSubmit = async (v: FormValues) => {
    setSaving(true);
    try {
      if (task) {
        await updateTask(task.id, v);
        toast.success('Task updated');
      } else {
        await addTask(v);
        toast.success('Task created');
      }
      onClose();
    } catch (e) {
      toast.error(`Could not save task: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title={task ? 'Edit task' : 'New task'} size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Task title" required error={errors.title?.message} className="sm:col-span-2">
          <Input {...register('title')} />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea {...register('description')} />
        </Field>
        <Field label="Related project">
          <Select
            value={projectId}
            onChange={(e) => {
              setValue('projectId', e.target.value);
              setValue('platformId', '');
              setValue('opId', '');
              setValue('milestoneId', '');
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
        <Field label="Related platform">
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
        <Field label="Related OP">
          <Select value={opId} onChange={(e) => setValue('opId', e.target.value)} disabled={!projectId}>
            <option value="">— None —</option>
            {opOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Milestone">
          <Select value={milestoneId} onChange={(e) => setValue('milestoneId', e.target.value)} disabled={!project}>
            <option value="">— None —</option>
            {project?.workflow.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Priority">
          <Select {...register('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
        </Field>
        <Field label="Status">
          <Select {...register('status')}>
            {TASK_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Start date">
          <Input type="date" {...register('startDate')} />
        </Field>
        <Field label="Due date" error={errors.dueDate?.message}>
          <Input type="date" {...register('dueDate')} />
        </Field>
        <Field label="Remarks" className="sm:col-span-2">
          <Input {...register('remarks')} />
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : task ? 'Save changes' : 'Create task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
