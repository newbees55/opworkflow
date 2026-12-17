import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PLATFORM_STATUSES, type Platform } from '@/types';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useProjectStore } from '@/store/projectStore';
import { toast } from '@/store/uiStore';
import { PLATFORM_TYPES } from '@/utils/constants';

const schema = z.object({
  code: z.string().trim().min(1, 'Platform code is required').max(30),
  name: z.string().trim().min(1, 'Platform name is required').max(150),
  type: z.string(),
  description: z.string().max(2000),
  status: z.enum(PLATFORM_STATUSES),
  remarks: z.string().max(2000),
});
type FormValues = z.infer<typeof schema>;

const EMPTY: FormValues = {
  code: '',
  name: '',
  type: PLATFORM_TYPES[0],
  description: '',
  status: 'Planning',
  remarks: '',
};

export function PlatformForm({
  open,
  onClose,
  projectId,
  platform,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  platform?: Platform;
}) {
  const addPlatform = useProjectStore((s) => s.addPlatform);
  const updatePlatform = useProjectStore((s) => s.updatePlatform);
  const [saving, setSaving] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    if (platform) {
      const { code, name, type, description, status, remarks } = platform;
      reset({ code, name, type, description, status, remarks });
    } else reset(EMPTY);
  }, [open, platform, reset]);

  const onSubmit = async (v: FormValues) => {
    setSaving(true);
    try {
      if (platform) {
        await updatePlatform(platform.id, v);
        toast.success('Platform updated');
      } else {
        await addPlatform({ ...v, projectId });
        toast.success('Platform added');
      }
      onClose();
    } catch (e) {
      toast.error(`Could not save platform: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} title={platform ? 'Edit platform' : 'Add platform'}>
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Platform code" required error={errors.code?.message}>
          <Input {...register('code')} placeholder="e.g. SP-SA" />
        </Field>
        <Field label="Status">
          <Select {...register('status')}>
            {PLATFORM_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Platform name" required error={errors.name?.message}>
          <Input {...register('name')} />
        </Field>
        <Field label="Platform type">
          <Select {...register('type')}>
            {PLATFORM_TYPES.map((t) => (
              <option key={t}>{t}</option>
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
            {saving ? 'Saving…' : platform ? 'Save changes' : 'Add platform'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
