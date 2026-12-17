import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { COMMENT_STATUSES, type OP, type Project, type ReviewComment } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useOpStore } from '@/store/opStore';
import { toast } from '@/store/uiStore';

const schema = z.object({
  reference: z.string().max(40),
  milestoneId: z.string(),
  reviewCycleId: z.string(),
  reviewer: z.string().max(100),
  description: z.string().trim().min(1, 'Describe the comment').max(4000),
  response: z.string().max(4000),
  responsiblePerson: z.string().max(100),
  dueDate: z.string(),
  status: z.enum(COMMENT_STATUSES),
  remarks: z.string().max(2000),
});
type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  reference: '',
  milestoneId: '',
  reviewCycleId: '',
  reviewer: '',
  description: '',
  response: '',
  responsiblePerson: '',
  dueDate: '',
  status: 'Open',
  remarks: '',
};

export function CommentForm({
  open,
  onClose,
  op,
  project,
  comment,
}: {
  open: boolean;
  onClose: () => void;
  op: OP;
  project: Project;
  comment?: ReviewComment;
}) {
  const addComment = useOpStore((s) => s.addComment);
  const updateComment = useOpStore((s) => s.updateComment);
  const allReviews = useOpStore((s) => s.reviews);
  const [saving, setSaving] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  const milestoneId = watch('milestoneId');
  const reviewCycleId = watch('reviewCycleId');
  const cycles = allReviews
    .filter((r) => r.opId === op.id && r.milestoneId === milestoneId)
    .sort((a, b) => a.order - b.order);

  useEffect(() => {
    if (!open) return;
    if (comment) {
      reset({
        reference: comment.reference,
        milestoneId: comment.milestoneId,
        reviewCycleId: comment.reviewCycleId,
        reviewer: comment.reviewer,
        description: comment.description,
        response: comment.response,
        responsiblePerson: comment.responsiblePerson,
        dueDate: comment.dueDate,
        status: comment.status,
        remarks: comment.remarks,
      });
    } else {
      reset({ ...EMPTY, responsiblePerson: op.responsiblePerson });
    }
  }, [open, comment, op.responsiblePerson, reset]);

  const onSubmit = async (v: FormValues) => {
    setSaving(true);
    try {
      if (comment) {
        await updateComment(comment.id, v);
        toast.success('Comment updated');
      } else {
        await addComment({ ...v, opId: op.id });
        toast.success('Comment added');
      }
      onClose();
    } catch (e) {
      toast.error(`Could not save comment: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={comment ? 'Edit comment' : 'New review comment'}
      description="Link the comment to a milestone and review cycle to keep reviews traceable."
      size="lg"
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Comment reference" hint="Leave blank to auto-number (C-001…)">
          <Input {...register('reference')} placeholder="e.g. NND1-012" />
        </Field>
        <Field label="Status">
          <Select {...register('status')}>
            {COMMENT_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Review stage (milestone)">
          <Select
            value={milestoneId}
            onChange={(e) => {
              setValue('milestoneId', e.target.value);
              setValue('reviewCycleId', '');
            }}
          >
            <option value="">— Not linked —</option>
            {project.workflow.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Review cycle">
          <Select value={reviewCycleId} onChange={(e) => setValue('reviewCycleId', e.target.value)} disabled={!milestoneId}>
            <option value="">— Not linked —</option>
            {cycles.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Reviewer">
          <Input {...register('reviewer')} />
        </Field>
        <Field label="Responsible person">
          <Input {...register('responsiblePerson')} />
        </Field>
        <Field label="Comment description" required error={errors.description?.message} className="sm:col-span-2">
          <Textarea {...register('description')} />
        </Field>
        <Field label="Response / proposed action" className="sm:col-span-2">
          <Textarea {...register('response')} />
        </Field>
        <Field label="Due date">
          <Input type="date" {...register('dueDate')} />
        </Field>
        <Field label="Remarks">
          <Input {...register('remarks')} />
        </Field>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : comment ? 'Save changes' : 'Add comment'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
