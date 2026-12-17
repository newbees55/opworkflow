import { Hammer } from 'lucide-react';
import { EmptyState } from '@/components/ui/feedback';

/** Honest marker for modules scheduled in a later build phase. Not a mock UI. */
export function PhaseNotice({ module, phase }: { module: string; phase: number }) {
  return (
    <EmptyState
      icon={<Hammer className="h-8 w-8" />}
      title={`${module} is built in Phase ${phase}`}
      description="This module is not implemented yet. The database tables and types it will use already exist."
    />
  );
}
