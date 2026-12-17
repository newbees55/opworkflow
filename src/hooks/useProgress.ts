import { useMemo } from 'react';
import { useProjectStore } from '@/store/projectStore';
import { useOpStore } from '@/store/opStore';
import { computeProgress, type OPProgress } from '@/utils/progress';

/** Progress for every OP, recalculated whenever projects, OPs or reviews change. */
export function useProgressMap(): Map<string, OPProgress> {
  const projects = useProjectStore((s) => s.projects);
  const ops = useOpStore((s) => s.ops);
  const reviews = useOpStore((s) => s.reviews);

  return useMemo(() => {
    const byOp = new Map<string, typeof reviews>();
    for (const r of reviews) {
      const list = byOp.get(r.opId);
      if (list) list.push(r);
      else byOp.set(r.opId, [r]);
    }
    const map = new Map<string, OPProgress>();
    for (const op of ops) {
      const project = projects.find((p) => p.id === op.projectId);
      if (project) map.set(op.id, computeProgress(project.workflow, byOp.get(op.id) ?? []));
    }
    return map;
  }, [projects, ops, reviews]);
}
