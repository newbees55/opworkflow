import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { History, Pencil, Plus, Trash2 } from 'lucide-react';
import type { OP, Project, Revision } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Field, Input, Textarea } from '@/components/ui/form';
import { EmptyState } from '@/components/ui/feedback';
import { useOpStore } from '@/store/opStore';
import { confirmAction, toast } from '@/store/uiStore';
import { fmtDate, todayStr } from '@/utils/date';

const schema = z.object({
  revisionNumber: z.string().trim().min(1, 'Revision number is required').max(20),
  submissionDate: z.string(),
  reviewStage: z.string().max(100),
  changes: z.string().max(4000),
  remarks: z.string().max(2000),
  setCurrent: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

export function RevisionsTab({ op, project }: { op: OP; project: Project }) {
  const allRevisions = useOpStore((s) => s.revisions);
  const addRevision = useOpStore((s) => s.addRevision);
  const updateRevision = useOpStore((s) => s.updateRevision);
  const deleteRevision = useOpStore((s) => s.deleteRevision);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Revision | undefined>();
  const [saving, setSaving] = useState(false);

  const list = useMemo(
    () =>
      allRevisions
        .filter((r) => r.opId === op.id)
        .sort((a, b) => (b.submissionDate || b.createdAt).localeCompare(a.submissionDate || a.createdAt)),
    [allRevisions, op.id],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { revisionNumber: '', submissionDate: '', reviewStage: '', changes: '', remarks: '', setCurrent: true },
  });

  useEffect(() => {
    if (!formOpen) return;
    if (editing) {
      reset({
        revisionNumber: editing.revisionNumber,
        submissionDate: editing.submissionDate,
        reviewStage: editing.reviewStage,
        changes: editing.changes,
        remarks: editing.remarks,
        setCurrent: editing.revisionNumber === op.currentRevision,
      });
    } else {
      reset({ revisionNumber: '', submissionDate: todayStr(), reviewStage: '', changes: '', remarks: '', setCurrent: true });
    }
  }, [formOpen, editing, op.currentRevision, reset]);

  const onSubmit = async (v: FormValues) => {
    const { setCurrent, ...data } = v;
    setSaving(true);
    try {
      if (editing) {
        await updateRevision(editing.id, data, setCurrent);
        toast.success('Revision updated');
      } else {
        await addRevision({ ...data, opId: op.id }, setCurrent);
        toast.success('Revision recorded');
      }
      setFormOpen(false);
    } catch (e) {
      toast.error(`Could not save revision: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (r: Revision) => {
    const ok = await confirmAction({
      title: `Delete revision ${r.revisionNumber}?`,
      description: 'This removes the revision record. The OP’s current revision field is not changed.',
      confirmLabel: 'Delete revision',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteRevision(r.id);
      toast.success('Revision deleted');
    } catch {
      toast.error('Could not delete revision');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">Current revision: <span className="font-medium text-fg">{op.currentRevision || '—'}</span></p>
        <Button
          onClick={() => {
            setEditing(undefined);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" /> Add revision
        </Button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<History className="h-8 w-8" />}
          title="No revisions recorded"
          description="Log each issued revision with the review stage and a description of what changed."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {list.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">Rev {r.revisionNumber}</span>
                {r.revisionNumber === op.currentRevision && <Badge tone="success">Current</Badge>}
                {r.reviewStage && <Badge tone="primary">{r.reviewStage}</Badge>}
                <span className="text-xs text-muted">Submitted {fmtDate(r.submissionDate)}</span>
                <span className="ml-auto flex">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Edit revision"
                    onClick={() => {
                      setEditing(r);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label="Delete revision" onClick={() => onDelete(r)}>
                    <Trash2 className="h-4 w-4 text-danger" />
                  </Button>
                </span>
              </div>
              {r.changes && <p className="mt-2 whitespace-pre-wrap text-sm">{r.changes}</p>}
              {r.remarks && <p className="mt-1 text-xs text-muted">Remarks: {r.remarks}</p>}
            </Card>
          ))}
        </div>
      )}

      <Modal open={formOpen} onOpenChange={(o) => !o && setFormOpen(false)} title={editing ? 'Edit revision' : 'Add revision'}>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Revision number" required error={errors.revisionNumber?.message}>
            <Input {...register('revisionNumber')} placeholder="e.g. B" />
          </Field>
          <Field label="Submission date">
            <Input type="date" {...register('submissionDate')} />
          </Field>
          <Field label="Review stage" className="sm:col-span-2">
            <Input {...register('reviewStage')} list="stage-options" placeholder="e.g. IFR" />
            <datalist id="stage-options">
              {project.workflow.map((m) => (
                <option key={m.id} value={m.name} />
              ))}
            </datalist>
          </Field>
          <Field label="Description of changes" className="sm:col-span-2">
            <Textarea {...register('changes')} />
          </Field>
          <Field label="Remarks" className="sm:col-span-2">
            <Input {...register('remarks')} />
          </Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" {...register('setCurrent')} className="h-4 w-4 accent-primary" />
            Set as the OP’s current revision
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add revision'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
