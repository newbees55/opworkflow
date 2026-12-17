import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2, X } from 'lucide-react';
import type { CompletionRule, WorkflowMilestone } from '@/types';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/form';
import { WORKFLOW_PRESETS, makeMilestone } from '@/utils/constants';
import { cn } from '@/utils/cn';

const RULE_LABELS: Record<CompletionRule, string> = {
  'final-cycle': 'Final review cycle Accepted/Completed',
  'all-cycles': 'All review cycles Accepted/Completed',
  'any-cycle': 'Any review cycle Accepted/Completed',
};

export function WorkflowEditor({
  value,
  onChange,
}: {
  value: WorkflowMilestone[];
  onChange: (next: WorkflowMilestone[]) => void;
}) {
  const [armed, setArmed] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  const patch = (i: number, p: Partial<WorkflowMilestone>) =>
    onChange(value.map((m, idx) => (idx === i ? { ...m, ...p } : m)));

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted">Presets:</span>
        {WORKFLOW_PRESETS.map((p) => (
          <Button key={p.label} size="sm" variant="secondary" onClick={() => onChange(p.build())}>
            {p.label}
          </Button>
        ))}
      </div>

      {value.length === 0 && (
        <p className="rounded-xl border border-dashed border-line p-4 text-center text-xs text-muted">
          No milestones yet. Add one below or pick a preset.
        </p>
      )}

      {value.map((m, i) => (
        <div
          key={m.id}
          draggable={armed === i}
          onDragStart={(e) => {
            setDragFrom(i);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(i);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragFrom !== null) move(dragFrom, i);
            setDragFrom(null);
            setDragOver(null);
            setArmed(null);
          }}
          onDragEnd={() => {
            setDragFrom(null);
            setDragOver(null);
            setArmed(null);
          }}
          className={cn(
            'rounded-xl border border-line bg-elevated/50 p-3',
            dragOver === i && dragFrom !== null && dragFrom !== i && 'border-primary',
          )}
        >
          <div className="flex items-center gap-2">
            <span
              className="cursor-grab touch-none text-muted"
              onMouseDown={() => setArmed(i)}
              onMouseUp={() => setArmed(null)}
              title="Drag to reorder"
            >
              <GripVertical className="h-4 w-4" />
            </span>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {i + 1}
            </span>
            <Input
              value={m.name}
              onChange={(e) => patch(i, { name: e.target.value })}
              placeholder="Milestone name (e.g. IFR)"
              aria-label="Milestone name"
              className="h-9"
            />
            <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="Move up">
              <ArrowUp className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              disabled={i === value.length - 1}
              onClick={() => move(i, i + 1)}
              aria-label="Move down"
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onChange(value.filter((_, idx) => idx !== i))}
              aria-label="Remove milestone"
            >
              <Trash2 className="h-4 w-4 text-danger" />
            </Button>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Input
              value={m.description}
              onChange={(e) => patch(i, { description: e.target.value })}
              placeholder="Description (optional)"
              aria-label="Milestone description"
              className="h-9"
            />
            <Select
              value={m.completionRule}
              onChange={(e) => patch(i, { completionRule: e.target.value as CompletionRule })}
              aria-label="Completion rule"
              className="h-9"
            >
              {(Object.keys(RULE_LABELS) as CompletionRule[]).map((r) => (
                <option key={r} value={r}>
                  {RULE_LABELS[r]}
                </option>
              ))}
            </Select>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-muted">Review cycles:</span>
            {m.defaultCycles.map((c, ci) => (
              <span key={ci} className="flex items-center gap-1 rounded-lg border border-line bg-card pl-2">
                <input
                  value={c}
                  onChange={(e) =>
                    patch(i, { defaultCycles: m.defaultCycles.map((x, xi) => (xi === ci ? e.target.value : x)) })
                  }
                  size={Math.max(c.length, 4)}
                  aria-label="Review cycle name"
                  className="bg-transparent py-1 text-xs focus:outline-none"
                />
                <button
                  onClick={() => patch(i, { defaultCycles: m.defaultCycles.filter((_, xi) => xi !== ci) })}
                  className="p-1 text-muted hover:text-danger"
                  aria-label="Remove review cycle"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() => patch(i, { defaultCycles: [...m.defaultCycles, `${m.name || 'Review'} ${m.defaultCycles.length + 1}`] })}
            >
              <Plus className="h-3 w-3" /> Cycle
            </Button>
          </div>
        </div>
      ))}

      <Button variant="outline" onClick={() => onChange([...value, makeMilestone('', ['Review 1'])])}>
        <Plus className="h-4 w-4" /> Add milestone
      </Button>
    </div>
  );
}
