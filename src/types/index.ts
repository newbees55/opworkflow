export const PROJECT_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PLATFORM_STATUSES = ['Planning', 'Active', 'On Hold', 'Completed'] as const;
export type PlatformStatus = (typeof PLATFORM_STATUSES)[number];

export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const REVIEW_STATUSES = [
  'Not Started',
  'In Preparation',
  'Submitted',
  'Under Review',
  'Comments Received',
  'Revision in Progress',
  'Resubmitted',
  'Accepted',
  'Completed',
] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const COMMENT_STATUSES = ['Open', 'In Progress', 'Responded', 'Pending Verification', 'Closed'] as const;
export type CommentStatus = (typeof COMMENT_STATUSES)[number];

export const TASK_STATUSES = ['To Do', 'In Progress', 'Waiting', 'Completed', 'Cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** 'Auto' = derived from workflow progress; 'On Hold' is a manual override. */
export const OP_STATUS_SETTINGS = ['Auto', 'On Hold'] as const;
export type OPStatusSetting = (typeof OP_STATUS_SETTINGS)[number];
export type OPEffectiveStatus = 'Not Started' | 'In Progress' | 'On Hold' | 'Completed';

export type CompletionRule = 'final-cycle' | 'all-cycles' | 'any-cycle';

export interface WorkflowMilestone {
  id: string;
  name: string;
  description: string;
  completionRule: CompletionRule;
  /** Review cycle names created for every new OP, e.g. ['NND 1', 'NND 2'] */
  defaultCycles: string[];
}

interface Base {
  id: string;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  isDemo?: boolean;
}

export interface Project extends Base {
  code: string;
  name: string;
  description: string;
  client: string;
  startDate: string; // yyyy-MM-dd or ''
  targetDate: string;
  status: ProjectStatus;
  remarks: string;
  workflow: WorkflowMilestone[];
}

export interface Platform extends Base {
  projectId: string;
  code: string;
  name: string;
  type: string;
  description: string;
  status: PlatformStatus;
  remarks: string;
}

export interface OP extends Base {
  projectId: string;
  platformId: string;
  title: string;
  documentNumber: string;
  documentType: string;
  description: string;
  responsiblePerson: string;
  priority: Priority;
  currentRevision: string;
  status: OPStatusSetting;
  remarks: string;
}

export interface ReviewCycle extends Base {
  opId: string;
  milestoneId: string;
  order: number;
  name: string;
  revisionNumber: string;
  submissionDate: string;
  returnedDate: string;
  status: ReviewStatus;
  reviewer: string;
  remarks: string;
  nextAction: string;
}

export interface ReviewComment extends Base {
  opId: string;
  reference: string;
  milestoneId: string;
  reviewCycleId: string;
  reviewer: string;
  description: string;
  response: string;
  responsiblePerson: string;
  dueDate: string;
  status: CommentStatus;
  remarks: string;
}

export interface Revision extends Base {
  opId: string;
  revisionNumber: string;
  submissionDate: string;
  reviewStage: string;
  changes: string;
  remarks: string;
}

export interface ActivityEntry {
  id: string;
  opId?: string;
  projectId?: string;
  message: string;
  kind: 'op' | 'milestone' | 'review' | 'comment' | 'revision' | 'project' | 'platform';
  createdAt: string;
  isDemo?: boolean;
}

export interface WorkLog extends Base {
  date: string;
  projectId: string;
  platformId: string;
  opId: string;
  title: string;
  description: string;
  category: string;
  hours: number | null;
  outcome: string;
  followUp: string;
  remarks: string;
}

export interface Task extends Base {
  title: string;
  description: string;
  projectId: string;
  platformId: string;
  opId: string;
  milestoneId: string;
  priority: Priority;
  startDate: string;
  dueDate: string;
  status: TaskStatus;
  remarks: string;
}

export interface Note extends Base {
  title: string;
  body: string;
  category: string;
  tags: string[];
  pinned: boolean;
  projectId: string;
  opId: string;
}

export interface Setting {
  key: string;
  value: unknown;
}
