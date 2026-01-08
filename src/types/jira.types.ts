export interface JiraTicket {
  id: string;
  key: string;
  summary: string;
  status: string;
  assignee?: {
    displayName: string;
    avatarUrl: string;
  };
  priority: string;
  issueType: string;
  updated: string;
  storyPoints?: number;
  sprint?: Sprint;
  children?: JiraTicket[]; // Child tasks (Dev, Test, etc.)
  subtasks?: JiraTicket[]; // Subtasks under tasks
  parentKey?: string;
  isSubtask: boolean;
  isChildTask: boolean;
  childStatuses?: string[]; // All unique statuses of children/subtasks
}

export interface Board {
  id: string;
  name: string;
  type: string;
}

export interface Sprint {
  id: string;
  name: string;
  state: string;
  startDate?: string;
  endDate?: string;
}

export interface Team {
  id: string;
  name: string;
  boards: Board[];
}

export type ColumnStatus = 'to-do' | 'inprogress' | 'review' | 'blocked' | 'done';

export interface KanbanColumn {
  id: ColumnStatus;
  title: string;
  tickets: JiraTicket[];
}

export const ISSUE_TYPE_COLORS: Record<string, string> = {
  'Story': '#63BA3C',
  'Task': '#4BADE8',
  'Bug': '#E5493A',
  'Epic': '#904EE2',
  'Sub-task': '#6554C0',
  'Subtask': '#6554C0',
  'Sub task': '#6554C0',
  'Improvement': '#00875A',
  'New Feature': '#0052CC',
  'Development': '#0052CC',
  'Testing': '#FF991F',
  'Test': '#FF991F',
};