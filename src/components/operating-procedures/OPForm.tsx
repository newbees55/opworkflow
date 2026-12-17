import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { OP_STATUS_SETTINGS, PRIORITIES, type OP, type Project } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useOpStore } from '@/store/opStore';
import { toast } from '@/store/uiStore';
import { DOCUMENT_TYPES } from '@/utils/constants';

const schema = z.object({
  title: z.string().trim().min(1, 'OP title is required').max(200),
  documentNumber: z.string().max(80),
  documentType: z.string(),
  description: z.string().max(2000),
  responsiblePerson: z.string().max(100),
  priority: z.enum(PRIORITIES),
  currentRevision: z.string().max(20),
  status: z.enum(OP_STATUS_SETTINGS),
  remarks: z.string().max(2000),
});
type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  title: '',
  documentNumber: '',
  documentType: DOCUMENT_TYPES[0],
  description: '',
  responsiblePerson: '',
  priority: 'Medium',
  currentRevision: 'A',
  status: 'Auto',
  remarks: '',
};

export function OPForm({
  open,
  onClose,
  project,
  platformId,
  op,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
  platformId: string;
  op?: OP;
  onSaved?: (op: OP) => void;
}) {
  const addOP = useOpStore((s) => s.addOP);
  const updateOP = useOpStore((s) => s.updateOP);
  const [saving, setSaving] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    if (op) {
      const { title, documentNumber, documentType, description, responsiblePerson, priority, currentRevision, status, remarks } = op;
      reset({ title, documentNumber, documentType, description, responsiblePerson, priority, currentRevision, status, remarks });
    } else reset(EMPTY);
  }, [open, op, reset]);

  const onSubmit = async (v: FormValues) => {
    setSaving(true);
    try {
      if (op) {
        await updateOP(op.id, v);
        toast.success('OP updated');
        onSaved?.({ ...op, ...v });
      } else {
        const created = await addOP({ ...v, projectId: project.id, platformId }, project);
        toast.success('OP created with the project workflow');
        onSaved?.(created);
      }
      onClose();
    } catch (e) {
      toast.error(`Could not save OP: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={op ? 'Edit Operating Procedure' : 'New Operating Procedure'}
      description={`Workflow: ${project.workflow.map((m) => m.name).join(' → ')}`}
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="OP title" required error={errors.title?.message} className="sm:col-span-2">
          <Input {...register('title')} placeholder="e.g. Firewater System" />
        </Field>
        <Field label="Document number">
          <Input {...register('documentNumber')} />
        </Field>
        <Field label="Document type">
          <Select {...register('documentType')}>
            {DOCUMENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </Field>
        <Field label="Responsible person (optional)">
          <Input {...register('responsiblePerson')} />
        </Field>
        <Field label="Priority">
          <Select {...register('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
        </Field>
        <Field label="Current revision">
          <Input {...register('currentRevision')} />
        </Field>
        <Field label="Overall status" hint="Auto follows workflow progress; On Hold pauses the OP.">
          <Select {...register('status')}>
            {OP_STATUS_SETTINGS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea {...register('description')} />
        </Field>
        <Field label="Remarks" className="sm:col-span-2">
          <Textarea {...register('remarks')} />
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : op ? 'Save changes' : 'Create OP'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
