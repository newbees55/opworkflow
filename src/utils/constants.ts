import type { WorkflowMilestone } from '@/types';
import { uid } from './date';

export const PLATFORM_TYPES = [
  'Wellhead Platform',
  'Central Processing Platform',
  'Riser Platform',
  'Living Quarters',
  'Bridge-linked Platform',
  'FPSO / Floating Unit',
  'Other',
];

export const DOCUMENT_TYPES = [
  'Operating Procedure',
  'Operating Philosophy',
  'Cause & Effect',
  'Process Description',
  'Other',
];

export const WORK_CATEGORIES = [
  'Document Preparation',
  'Review / Comment Resolution',
  'Meeting',
  'Site / Workshop',
  'Coordination',
  'Other',
];

export const NOTE_CATEGORIES = [
  'Technical Notes',
  'Meeting Notes',
  'Project References',
  'Lessons Learned',
  'General Notes',
];

export function makeMilestone(name: string, cycles: string[] = [], description = ''): WorkflowMilestone {
  return { id: uid(), name, description, completionRule: 'final-cycle', defaultCycles: cycles };
}

export interface WorkflowPreset {
  label: string;
  build: () => WorkflowMilestone[];
}

export const WORKFLOW_PRESETS: WorkflowPreset[] = [
  {
    label: 'DDC → IDC → IFR → AFU / Final',
    build: () => [
      makeMilestone('DDC', ['DDC Review']),
      makeMilestone('IDC', ['IDC Review']),
      makeMilestone('IFR', ['NND 1', 'NND 2']),
      makeMilestone('AFU / Final', ['Final Approval']),
    ],
  },
  {
    label: 'DDC → IFR → Final',
    build: () => [
      makeMilestone('DDC', ['DDC Review']),
      makeMilestone('IFR', ['NND 1', 'NND 2', 'NND 3']),
      makeMilestone('Final', ['Final Approval']),
    ],
  },
  {
    label: 'IFR → Final',
    build: () => [makeMilestone('IFR', ['NND 1', 'NND 2']), makeMilestone('Final', ['Final Approval'])],
  },
];

export const PROJECT_COLORS = ['#3B82F6', '#8B5CF6', '#22C55E', '#F59E0B', '#EF4444', '#06B6D4', '#EC4899', '#84CC16'];

export function projectColor(index: number): string {
  return PROJECT_COLORS[((index % PROJECT_COLORS.length) + PROJECT_COLORS.length) % PROJECT_COLORS.length];
}

export const opPath = (op: { projectId: string; platformId: string; id: string }): string =>
  `/projects/${op.projectId}/platforms/${op.platformId}/ops/${op.id}`;
