export type NavView =
  | 'dashboard'
  | 'office'
  | 'brain'
  | 'employees'
  | 'tasks'
  | 'approvals'
  | 'activity'
  | 'reports'
  | 'competitors'
  | 'training'
  | 'skills'
  | 'research'
  | 'communication'
  | 'tools'
  | 'analytics'
  | 'settings';

export type EmployeeDepartment =
  | 'Executive'
  | 'Intelligence'
  | 'Creative'
  | 'Production'
  | 'Publishing'
  | 'Engineering'
  | 'Governance';

export type EmployeeStatus =
  | 'Available'
  | 'Idle'
  | 'Working — demo'
  | 'Reviewing — demo'
  | 'Waiting — demo'
  | 'Paused — demo';

export type OfficeRoomId =
  | 'hq'
  | 'creative-studio'
  | 'production-qa'
  | 'operation'
  | 'lower-left'
  | 'lower-right-top'
  | 'lower-right-bottom';

export interface EmployeeAvatarConfig {
  skin: string;
  hair: string;
  hairStyle: 'short' | 'bob' | 'spiky' | 'long' | 'parted' | 'curly';
  shirt: string;
  accent: string;
  initials: string;
}

export interface OfficeCoordinate {
  roomId: OfficeRoomId;
  x: number;
  y: number;
}

export interface EmployeeDeliverable {
  id: string;
  title: string;
  version: string;
  status: 'Draft — demo' | 'In Review — demo' | 'Ready — demo';
  updatedAt: string;
}

export interface Employee {
  id: string;
  employeeCode: string; // E01..E20
  name: string; // Clean descriptive label matching role
  role: string;
  department: EmployeeDepartment;
  description: string;
  responsibilities: string[];
  skills: string[];
  status: EmployeeStatus;
  avatar: EmployeeAvatarConfig;
  officePosition: OfficeCoordinate;
  tools: { name: string; category: string; status: 'Not connected' | 'Planned' }[];
  permissionsSummary: string;
  deliverables: EmployeeDeliverable[];
  workspaceTabs: ('overview' | 'tasks' | 'communication' | 'deliverables' | 'skills' | 'tools' | 'activity')[];
}

export type SocialPlatformId = 'youtube' | 'instagram' | 'tiktok' | 'facebook' | 'x';

export interface SocialServerStation {
  id: SocialPlatformId;
  name: string;
  handlePlaceholder: string;
  rackLabel: string;
  connectionStatus: 'Not connected';
  demoModeNote: string;
  capabilities: string[];
  accentHex: string;
}

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type TaskStatus =
  | 'Backlog'
  | 'Pending'
  | 'In Progress — demo'
  | 'In Review — demo'
  | 'Blocked — demo'
  | 'Completed — demo'
  | 'Paused — demo';

export interface DemoTask {
  id: string;
  title: string;
  description: string;
  assigneeCode: string; // E01..E20
  priority: TaskPriority;
  status: TaskStatus;
  category: string;
  createdDate: string;
  dueDate: string;
  dependencies: string[];
  notes: string;
  approvalRequired: boolean;
}

export type ActivityType = 'task' | 'review' | 'system' | 'knowledge' | 'coordination' | 'communication';

export interface DemoActivity {
  id: string;
  employeeCode: string;
  summary: string;
  detail: string;
  timestamp: string;
  dateGroup: 'Today (Demo)' | 'Yesterday (Demo)' | 'Earlier (Demo)';
  type: ActivityType;
  status: 'Demo' | 'Reviewing — demo' | 'Paused — demo' | 'Waiting — demo';
}

export type ApprovalType =
  | 'Video package'
  | 'Publishing preparation'
  | 'Tool access request'
  | 'Resource request'
  | 'Sub-agent request'
  | 'Download request';

export type ApprovalStatus = 'Pending — demo' | 'Approved — demo' | 'Rejected — demo' | 'Changes requested — demo';

export interface DemoApproval {
  id: string;
  type: ApprovalType;
  title: string;
  requestingEmployeeCode: string;
  description: string;
  version: string;
  destination: string;
  sampleTitle?: string;
  sampleDescription?: string;
  date: string;
  status: ApprovalStatus;
}

export interface DemoSubAgent {
  id: string;
  parentCode: string; // E01..E20
  name: string;
  task: string;
  plannedProvider: string;
  status: 'Working — demo' | 'Paused — demo' | 'Awaiting approval — demo' | 'Idle — demo' | 'Disabled — demo';
  progress: number;
  estimatedRam: string;
  estimatedCost: string;
}

export interface DemoMessage {
  id: string;
  threadId: string; // 'brain' or 'E01'..'E20'
  sender: 'Owner' | 'System (Demo)' | string;
  text: string;
  timestamp: string;
}

export interface DemoCompetitor {
  id: string;
  name: string;
  handle: string;
  platform: 'YouTube' | 'Instagram' | 'TikTok' | 'Facebook' | 'X';
  category: 'AI Tools' | 'Creator Tech' | 'Automation' | 'Education';
  sampleFollowers: string;
  reviewStatus: 'In Review — demo' | 'Watchlist — demo' | 'Candidate — demo';
  notes: string;
}

export interface DemoSkill {
  id: string;
  name: string;
  category:
    | 'Research'
    | 'Writing'
    | 'Content planning'
    | 'Video editing'
    | 'Quality assurance'
    | 'Publishing preparation'
    | 'Software testing'
    | 'Security'
    | 'Knowledge management';
  assignedTo: string[];
  level: 'Core' | 'Intermediate' | 'Advanced';
  description: string;
}

export interface DemoTrainingModule {
  id: string;
  title: string;
  employeeCodes: string[];
  progress: number;
  status: 'In Progress — demo' | 'Scheduled — demo' | 'Completed — demo';
  focusArea: string;
}

export interface DemoResearchItem {
  id: string;
  title: string;
  ownerCode: string;
  stage: 'Candidate topic' | 'Review queue' | 'Saved reference';
  summary: string;
  updatedAt: string;
}

export type DashboardPanelId =
  | 'overview'
  | 'office-preview'
  | 'approvals'
  | 'activity'
  | 'employees'
  | 'storage'
  | 'competitors'
  | 'health'
  | 'reports'
  | 'subagents'
  | 'quick-actions'
  | 'training'
  | 'skills'
  | 'research'
  | 'communication'
  | 'ai-tools';

export type LayoutPreset = 'full' | 'minimal' | 'immersive' | 'custom';

export interface PanelConfig {
  id: DashboardPanelId;
  title: string;
  visible: boolean;
  minimized: boolean;
  wide: boolean; // true = full row span (12 cols), false = half (6 cols)
  order: number;
}

export interface OfficeCameraState {
  scale: number;
  x: number;
  y: number;
}
