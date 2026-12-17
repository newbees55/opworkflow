import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useUIStore } from '@/store/uiStore';
import { Button } from './button';
import { Input } from './form';
import { Modal } from './modal';
import { cn } from '@/utils/cn';

export function Toaster() {
  const toasts = useUIStore((s) => s.toasts);
  const dismiss = useUIStore((s) => s.dismissToast);
  const icons = {
    success: <CheckCircle2 className="h-4 w-4 text-success" />,
    error: <XCircle className="h-4 w-4 text-danger" />,
    info: <Info className="h-4 w-4 text-primary" />,
  };
  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 md:bottom-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line bg-elevated px-4 py-3 text-sm shadow-card"
        >
          {icons[t.type]}
          <span className="flex-1">{t.message}</span>
          <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-muted hover:text-fg">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ConfirmHost() {
  const state = useUIStore((s) => s.confirmState);
  const close = useUIStore((s) => s.closeConfirm);
  const [typed, setTyped] = useState('');

  useEffect(() => setTyped(''), [state]);

  if (!state) return null;
  const locked = !!state.requireText && typed !== state.requireText;
  return (
    <Modal
      open
      onOpenChange={(o) => {
        if (!o) close(false);
      }}
      title={state.title}
      description={state.description}
      size="sm"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3 text-sm text-muted">
          <AlertTriangle className={cn('mt-0.5 h-5 w-5 shrink-0', state.danger ? 'text-danger' : 'text-warning')} />
          <p>{state.description ?? 'Are you sure?'}</p>
        </div>
        {state.requireText && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted">
              Type <strong className="text-fg">{state.requireText}</strong> to confirm
            </span>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => close(false)}>
            Cancel
          </Button>
          <Button variant={state.danger ? 'danger' : 'default'} disabled={locked} onClick={() => close(true)}>
            {state.confirmLabel ?? 'Confirm'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      {icon && <div className="text-muted">{icon}</div>}
      <p className="text-sm font-semibold">{title}</p>
      {description && <p className="max-w-sm text-xs text-muted">{description}</p>}
      {action}
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} />;
}
