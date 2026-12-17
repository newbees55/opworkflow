import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PROJECT_STATUSES, type Project, type WorkflowMilestone } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { WorkflowEditor } from '@/components/workflow/WorkflowEditor';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { toast } from '@/store/uiStore';
import { WORKFLOW_PRESETS } from '@/utils/constants';

const schema = z
  .object({
    code: z.string().trim().min(1, 'Project code is required').max(30),
    name: z.string().trim().min(1, 'Project name is required').max(150),
    description: z.string().max(2000),
    client: z.string().max(150),
    startDate: z.string(),
    targetDate: z.string(),
    status: z.enum(PROJECT_STATUSES),
    remarks: z.string().max(2000),
  })
  .refine((v) => !v.startDate || !v.targetDate || v.targetDate >= v.startDate, {
    path: ['targetDate'],
    message: 'Target date cannot be before start date',
  });

type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  code: '',
  name: '',
  description: '',
  client: '',
  startDate: '',
  targetDate: '',
  status: 'Planning',
  remarks: '',
};

export function ProjectForm({
  open,
  onClose,
  project,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  project?: Project;
  onSaved?: (p: Project) => void;
}) {
  const addProject = useProjectStore((s) => s.addProject);
  const updateProject = useProjectStore((s) => s.updateProject);
  const projects = useProjectStore((s) => s.projects);
  const [workflow, setWorkflow] = useState<WorkflowMilestone[]>([]);
  const [workflowError, setWorkflowError] = useState('');
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    if (project) {
      const { code, name, description, client, startDate, targetDate, status, remarks } = project;
      reset({ code, name, description, client, startDate, targetDate, status, remarks });
      setWorkflow(project.workflow.map((m) => ({ ...m, defaultCycles: [...m.defaultCycles] })));
    } else {
      reset(EMPTY);
      setWorkflow(WORKFLOW_PRESETS[0].build());
    }
    setWorkflowError('');
  }, [open, project, reset]);

  const onSubmit = async (values: FormValues) => {
    const cleaned = workflow.map((m) => ({
      ...m,
      name: m.name.trim(),
      defaultCycles: m.defaultCycles.map((c) => c.trim()).filter(Boolean),
    }));
    if (cleaned.length === 0) return setWorkflowError('Add at least one milestone.');
    if (cleaned.some((m) => !m.name)) return setWorkflowError('Every milestone needs a name.');
    if (cleaned.some((m) => m.defaultCycles.length === 0))
      return setWorkflowError('Every milestone needs at least one review cycle.');

    const dup = projects.find((p) => p.code.toLowerCase() === values.code.toLowerCase() && p.id !== project?.id);
    if (dup) return setError('code', { message: 'Another project already uses this code' });

    setSaving(true);
    try {
      if (project) {
        await updateProject(project.id, { ...values, workflow: cleaned });
        await useOpStore.getState().syncWorkflow(project.id);
        toast.success('Project updated');
        onSaved?.({ ...project, ...values, workflow: cleaned });
      } else {
        const created = await addProject({ ...values, workflow: cleaned });
        toast.success('Project created');
        onSaved?.(created);
      }
      onClose();
    } catch (e) {
      toast.error(`Could not save project: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={project ? 'Edit project' : 'New project'}
      description="Project details and the document workflow used by its OPs."
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Project code" required error={errors.code?.message}>
            <Input {...register('code')} placeholder="e.g. P1105" />
          </Field>
          <Field label="Status" error={errors.status?.message}>
            <Select {...register('status')}>
              {PROJECT_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Project name" required error={errors.name?.message} className="sm:col-span-2">
            <Input {...register('name')} placeholder="Project name" />
          </Field>
          <Field label="Client" error={errors.client?.message}>
            <Input {...register('client')} />
          </Field>
          <span className="hidden sm:block" />
          <Field label="Start date">
            <Input type="date" {...register('startDate')} />
          </Field>
          <Field label="Target completion date" error={errors.targetDate?.message}>
            <Input type="date" {...register('targetDate')} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea {...register('description')} />
          </Field>
          <Field label="Remarks" className="sm:col-span-2">
            <Textarea {...register('remarks')} />
          </Field>
        </div>

        <div className="border-t border-line pt-4">
          <h4 className="text-sm font-semibold">Document workflow</h4>
          <p className="mb-3 mt-0.5 text-xs text-muted">
            Milestones apply to every OP in this project, in order. Review cycle names are created for each OP;
            changing them later keeps existing review data.
          </p>
          <WorkflowEditor value={workflow} onChange={setWorkflow} />
          {workflowError && <p className="mt-2 text-xs text-danger">{workflowError}</p>}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
