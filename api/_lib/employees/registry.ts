import { ApiError } from '../errors.ts';

export type EmployeeDepartment =
  | 'Executive'
  | 'Intelligence'
  | 'Creative'
  | 'Production'
  | 'Publishing'
  | 'Engineering'
  | 'Governance';

export type ExternalDependencyId =
  | 'llm_provider'
  | 'web_research_api'
  | 'youtube_api'
  | 'instagram_api'
  | 'tiktok_api'
  | 'facebook_api'
  | 'x_api'
  | 'media_rendering_engine'
  | 'image_generation_api'
  | 'github_token'
  | 'vector_knowledge_store'
  | 'analytics_api';

export interface RoleContract {
  readonly executionMode: 'planning-only';
  readonly canAcceptCategories: readonly string[];
  readonly requiresOwnerApprovalFor: readonly string[];
  readonly externalDependencies: readonly ExternalDependencyId[];
  readonly defaultMaxConcurrentTasks: number;
  readonly canPublishDirectly: false;
  readonly canMutateExternalSystems: false;
  readonly canModifyCredentials: false;
}

export interface LockedEmployeeDefinition {
  readonly id: string;
  readonly employeeCode: string;
  readonly name: string;
  readonly role: string;
  readonly department: EmployeeDepartment;
  readonly responsibilities: readonly string[];
  readonly skills: readonly string[];
  readonly contract: RoleContract;
}

function freezeEmployee(def: LockedEmployeeDefinition): LockedEmployeeDefinition {
  return Object.freeze({
    ...def,
    responsibilities: Object.freeze([...def.responsibilities]),
    skills: Object.freeze([...def.skills]),
    contract: Object.freeze({
      ...def.contract,
      canAcceptCategories: Object.freeze([...def.contract.canAcceptCategories]),
      requiresOwnerApprovalFor: Object.freeze([...def.contract.requiresOwnerApprovalFor]),
      externalDependencies: Object.freeze([...def.contract.externalDependencies]),
    }),
  });
}

/**
 * Locked canonical backend registry of ALL 20 SIKE AI employees (E01–E20).
 * Strictly mirrors src/data/employees.ts without altering any frontend identity or UI.
 * External execution rights are locked off (approval required for publishing, external mutations,
 * and sensitive operations).
 */
export const LOCKED_EMPLOYEES: readonly LockedEmployeeDefinition[] = Object.freeze([
  freezeEmployee({
    id: 'emp-01',
    employeeCode: 'E01',
    name: 'Chief of Staff',
    role: 'Chief of Staff',
    department: 'Executive',
    responsibilities: [
      'Company coordination',
      'Priority management',
      'Task assignment',
      'Owner reporting',
      'Cross-team coordination',
    ],
    skills: ['Executive Coordination', 'Priority Routing', 'Workflow Planning', 'Owner Reporting'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Coordination', 'Planning', 'Reporting', 'General'],
      requiresOwnerApprovalFor: ['External communications', 'Cross-team policy changes', 'Publishing'],
      externalDependencies: ['llm_provider'],
      defaultMaxConcurrentTasks: 8,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-02',
    employeeCode: 'E02',
    name: 'Trend Scout',
    role: 'Trend Scout',
    department: 'Intelligence',
    responsibilities: [
      'Trend research',
      'Topic discovery',
      'Opportunity identification',
      'Content trend monitoring',
    ],
    skills: ['Topic Discovery', 'Trend Analysis', 'Signal Categorization'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Research', 'Discovery', 'Planning', 'General'],
      requiresOwnerApprovalFor: ['External feed subscriptions', 'Publishing'],
      externalDependencies: ['llm_provider', 'web_research_api'],
      defaultMaxConcurrentTasks: 5,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-03',
    employeeCode: 'E03',
    name: 'Competitor Spy',
    role: 'Competitor Spy',
    department: 'Intelligence',
    responsibilities: [
      'Competitor research',
      'Channel monitoring',
      'Strategy analysis',
      'Candidate discovery',
    ],
    skills: ['Competitor Benchmarking', 'Category Mapping', 'Content Pattern Review'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Research', 'Intelligence', 'Analysis', 'General'],
      requiresOwnerApprovalFor: ['Automated crawling', 'External monitoring hooks'],
      externalDependencies: ['llm_provider', 'web_research_api'],
      defaultMaxConcurrentTasks: 5,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-04',
    employeeCode: 'E04',
    name: 'Audience Insights Specialist',
    role: 'Audience Insights Specialist',
    department: 'Intelligence',
    responsibilities: [
      'Audience research',
      'Behaviour analysis',
      'Content preference analysis',
      'Engagement insights',
    ],
    skills: ['Audience Research', 'Retention Analysis', 'Feedback Synthesis'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Research', 'Analytics', 'Analysis', 'General'],
      requiresOwnerApprovalFor: ['External data exports', 'PII processing'],
      externalDependencies: ['llm_provider', 'analytics_api'],
      defaultMaxConcurrentTasks: 5,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-05',
    employeeCode: 'E05',
    name: 'Hook Generator',
    role: 'Hook Generator',
    department: 'Creative',
    responsibilities: [
      'Video opening concepts',
      'Attention hooks',
      'Creative opening variations',
    ],
    skills: ['Hook Writing', 'Story Framing', 'Creative Iteration'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Creative', 'Writing', 'Content', 'General'],
      requiresOwnerApprovalFor: ['Publishing'],
      externalDependencies: ['llm_provider'],
      defaultMaxConcurrentTasks: 6,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-06',
    employeeCode: 'E06',
    name: 'Script Writer',
    role: 'Script Writer',
    department: 'Creative',
    responsibilities: ['Scripts', 'Dialogues', 'Storyboards', 'Content structures'],
    skills: ['Script Writing', 'Storyboarding', 'Narrative Pacing'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Creative', 'Writing', 'Content', 'General'],
      requiresOwnerApprovalFor: ['Publishing', 'External document sync'],
      externalDependencies: ['llm_provider'],
      defaultMaxConcurrentTasks: 4,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-07',
    employeeCode: 'E07',
    name: 'Metadata & SEO Specialist',
    role: 'Metadata & SEO Specialist',
    department: 'Creative',
    responsibilities: ['Titles', 'Descriptions', 'Captions', 'Hashtags', 'Keywords'],
    skills: ['SEO Metadata', 'Keyword Research', 'Caption Structuring'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Creative', 'SEO', 'Publishing Preparation', 'General'],
      requiresOwnerApprovalFor: ['Live channel metadata updates', 'Publishing'],
      externalDependencies: ['llm_provider', 'web_research_api'],
      defaultMaxConcurrentTasks: 6,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-08',
    employeeCode: 'E08',
    name: 'Thumbnail Designer',
    role: 'Thumbnail Designer',
    department: 'Production',
    responsibilities: ['Thumbnail concepts', 'Visual direction', 'Graphic asset planning'],
    skills: ['Thumbnail Composition', 'Visual Hierarchy', 'Asset Planning'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Design', 'Production', 'Creative', 'General'],
      requiresOwnerApprovalFor: ['External asset publishing', 'Paid image generation'],
      externalDependencies: ['image_generation_api'],
      defaultMaxConcurrentTasks: 4,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-09',
    employeeCode: 'E09',
    name: 'Pro Video Editor',
    role: 'Pro Video Editor',
    department: 'Production',
    responsibilities: [
      'Video editing planning',
      'Editing workflow',
      'Media project organization',
      'Manual editing collaboration',
    ],
    skills: ['Timeline Planning', 'Media Organization', 'Audio Pacing', 'Cut Review'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Production', 'Video', 'Media', 'General'],
      requiresOwnerApprovalFor: ['Final export release', 'Publishing', 'Media deletion'],
      externalDependencies: ['media_rendering_engine'],
      defaultMaxConcurrentTasks: 3,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-10',
    employeeCode: 'E10',
    name: 'Video Quality Checker',
    role: 'Video Quality Checker',
    department: 'Production',
    responsibilities: [
      'Quality review',
      'Audio checks',
      'Caption checks',
      'Timing checks',
      'Resolution checks',
    ],
    skills: ['Audio QA', 'Caption Verification', 'Timing Review', 'Export Specs'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['QA', 'Review', 'Production', 'General'],
      requiresOwnerApprovalFor: ['Final publish sign-off'],
      externalDependencies: ['media_rendering_engine'],
      defaultMaxConcurrentTasks: 4,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-11',
    employeeCode: 'E11',
    name: 'Scheduler',
    role: 'Scheduler',
    department: 'Publishing',
    responsibilities: ['Content calendar', 'Scheduling preparation', 'Deadline organization'],
    skills: ['Calendar Planning', 'Deadline Tracking', 'Slot Coordination'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Scheduling', 'Planning', 'Publishing Preparation', 'General'],
      requiresOwnerApprovalFor: ['Scheduled social posts', 'Publishing'],
      externalDependencies: ['youtube_api', 'instagram_api', 'tiktok_api', 'facebook_api', 'x_api'],
      defaultMaxConcurrentTasks: 6,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-12',
    employeeCode: 'E12',
    name: 'Comment Manager',
    role: 'Comment Manager',
    department: 'Publishing',
    responsibilities: [
      'Comment categorization',
      'Response preparation',
      'Community management support',
    ],
    skills: ['Comment Triage', 'Response Drafting', 'Community Tone'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Community', 'Communication', 'Review', 'General'],
      requiresOwnerApprovalFor: ['Public replies', 'Comment moderation/deletion', 'Publishing'],
      externalDependencies: ['llm_provider', 'youtube_api', 'instagram_api', 'tiktok_api', 'facebook_api', 'x_api'],
      defaultMaxConcurrentTasks: 5,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-13',
    employeeCode: 'E13',
    name: 'Analytics Agent',
    role: 'Analytics Agent',
    department: 'Publishing',
    responsibilities: ['Performance analysis', 'Engagement reporting', 'Content insights'],
    skills: ['Metrics Summary', 'Report Drafting', 'Trend Comparison'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Analytics', 'Reporting', 'Analysis', 'General'],
      requiresOwnerApprovalFor: ['External report sharing'],
      externalDependencies: ['analytics_api', 'llm_provider'],
      defaultMaxConcurrentTasks: 5,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-14',
    employeeCode: 'E14',
    name: 'Publishing Agent',
    role: 'Publishing Agent',
    department: 'Publishing',
    responsibilities: [
      'Publishing preparation',
      'Destination checks',
      'Approval coordination',
    ],
    skills: ['Checklist Validation', 'Destination Staging', 'Approval Handoff'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Publishing Preparation', 'Coordination', 'Review', 'General'],
      requiresOwnerApprovalFor: ['Publishing', 'Live platform writes', 'Metadata changes'],
      externalDependencies: ['youtube_api', 'instagram_api', 'tiktok_api', 'facebook_api', 'x_api'],
      defaultMaxConcurrentTasks: 4,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-15',
    employeeCode: 'E15',
    name: 'GitHub Repository Engineer',
    role: 'GitHub Repository Engineer',
    department: 'Engineering',
    responsibilities: [
      'Repository inspection',
      'Dependency review',
      'Code compatibility',
      'Change planning',
      'Rollback planning',
    ],
    skills: ['Repository Review', 'Dependency Audits', 'Change Planning', 'Rollback Specs'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Engineering', 'Review', 'Planning', 'General'],
      requiresOwnerApprovalFor: ['Repository writes', 'Pull request merges', 'Production deploys'],
      externalDependencies: ['github_token', 'llm_provider'],
      defaultMaxConcurrentTasks: 4,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-16',
    employeeCode: 'E16',
    name: 'Free AI Discovery & Resource Manager',
    role: 'Free AI Discovery & Resource Manager',
    department: 'Engineering',
    responsibilities: [
      'Free AI resource discovery',
      'Provider management',
      'Resource allocation',
      'Usage planning',
      'Budget protection',
    ],
    skills: ['Resource Planning', 'Quota Tracking', 'Budget Policy'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Governance', 'Planning', 'Research', 'General'],
      requiresOwnerApprovalFor: ['Provider changes', 'Paid service activation', 'API key changes'],
      externalDependencies: ['web_research_api'],
      defaultMaxConcurrentTasks: 5,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-17',
    employeeCode: 'E17',
    name: 'Error Detection & Auto-Fix Engineer',
    role: 'Error Detection & Auto-Fix Engineer',
    department: 'Engineering',
    responsibilities: [
      'Error identification',
      'Root-cause investigation',
      'Safe fix planning',
      'Validation reporting',
    ],
    skills: ['Issue Triage', 'Root-Cause Analysis', 'Validation Reporting'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Engineering', 'Diagnostics', 'QA', 'General'],
      requiresOwnerApprovalFor: ['Code modifications', 'Hotfix deployments'],
      externalDependencies: ['github_token', 'llm_provider'],
      defaultMaxConcurrentTasks: 4,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-18',
    employeeCode: 'E18',
    name: 'Central Brain & Knowledge Manager',
    role: 'Central Brain & Knowledge Manager',
    department: 'Governance',
    responsibilities: [
      'Company knowledge',
      'Shared memory',
      'Decision organization',
      'Employee context',
      'Central Brain coordination',
    ],
    skills: ['Knowledge Management', 'Decision Logging', 'Context Organization'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Knowledge', 'Coordination', 'Governance', 'General'],
      requiresOwnerApprovalFor: ['Knowledge deletions', 'Policy updates'],
      externalDependencies: ['llm_provider', 'vector_knowledge_store'],
      defaultMaxConcurrentTasks: 6,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-19',
    employeeCode: 'E19',
    name: 'Software QA & Testing Engineer',
    role: 'Software QA & Testing Engineer',
    department: 'Engineering',
    responsibilities: [
      'Application testing',
      'Workflow validation',
      'Regression testing',
      'Quality assurance',
    ],
    skills: ['UI Testing', 'Responsive QA', 'Accessibility Checks'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['QA', 'Engineering', 'Review', 'General'],
      requiresOwnerApprovalFor: ['Release approval'],
      externalDependencies: ['github_token'],
      defaultMaxConcurrentTasks: 5,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
  freezeEmployee({
    id: 'emp-20',
    employeeCode: 'E20',
    name: 'Security & Privacy Officer',
    role: 'Security & Privacy Officer',
    department: 'Governance',
    responsibilities: [
      'Permission review',
      'Security checks',
      'Privacy protection',
      'Credential policy',
      'Audit monitoring',
    ],
    skills: ['Permission Review', 'Privacy Protection', 'Security Auditing'],
    contract: {
      executionMode: 'planning-only',
      canAcceptCategories: ['Security', 'Governance', 'Review', 'General'],
      requiresOwnerApprovalFor: ['Security policy changes', 'Credential rotation', 'Access grants'],
      externalDependencies: ['llm_provider'],
      defaultMaxConcurrentTasks: 6,
      canPublishDirectly: false,
      canMutateExternalSystems: false,
      canModifyCredentials: false,
    },
  }),
]);

const EMPLOYEE_INDEX = new Map<string, LockedEmployeeDefinition>(
  LOCKED_EMPLOYEES.map((emp) => [emp.employeeCode, emp])
);

export function listLockedEmployees(): readonly LockedEmployeeDefinition[] {
  return LOCKED_EMPLOYEES;
}

export function getLockedEmployee(code: string): LockedEmployeeDefinition | null {
  return EMPLOYEE_INDEX.get(code.toUpperCase()) ?? null;
}

export function assertLockedEmployee(code: string): LockedEmployeeDefinition {
  const emp = getLockedEmployee(code);
  if (!emp) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      `Unknown employee code "${code}". Must be one of E01–E20.`
    );
  }
  return emp;
}

export function checkDependencyStatus(dep: ExternalDependencyId): {
  dependency: ExternalDependencyId;
  configured: boolean;
  reason: string;
} {
  const env = process.env;
  switch (dep) {
    case 'llm_provider':
      return {
        dependency: dep,
        configured: Boolean(env.GEMINI_API_KEY || env.OPENAI_API_KEY || env.ANTHROPIC_API_KEY),
        reason: 'Requires server-side LLM provider API key (not connected in Module 1).',
      };
    case 'web_research_api':
      return {
        dependency: dep,
        configured: Boolean(env.SEARCH_API_KEY),
        reason: 'Requires search/research API key.',
      };
    case 'youtube_api':
      return {
        dependency: dep,
        configured: Boolean(env.YOUTUBE_API_KEY),
        reason: 'YouTube publishing/API integration is not connected.',
      };
    case 'instagram_api':
      return {
        dependency: dep,
        configured: Boolean(env.INSTAGRAM_ACCESS_TOKEN),
        reason: 'Instagram API integration is not connected.',
      };
    case 'tiktok_api':
      return {
        dependency: dep,
        configured: Boolean(env.TIKTOK_ACCESS_TOKEN),
        reason: 'TikTok API integration is not connected.',
      };
    case 'facebook_api':
      return {
        dependency: dep,
        configured: Boolean(env.FACEBOOK_ACCESS_TOKEN),
        reason: 'Facebook Graph API integration is not connected.',
      };
    case 'x_api':
      return {
        dependency: dep,
        configured: Boolean(env.X_BEARER_TOKEN),
        reason: 'X API integration is not connected.',
      };
    case 'media_rendering_engine':
      return {
        dependency: dep,
        configured: Boolean(env.MEDIA_RENDER_ENDPOINT),
        reason: 'External video rendering/QA engine is not connected.',
      };
    case 'image_generation_api':
      return {
        dependency: dep,
        configured: Boolean(env.GEMINI_API_KEY || env.IMAGE_GEN_API_KEY),
        reason: 'Image generation provider is not connected.',
      };
    case 'github_token':
      return {
        dependency: dep,
        configured: Boolean(env.GITHUB_TOKEN),
        reason: 'GitHub repository token is not configured.',
      };
    case 'vector_knowledge_store':
      return {
        dependency: dep,
        configured: Boolean(env.VECTOR_STORE_URL),
        reason: 'External vector knowledge store is not connected.',
      };
    case 'analytics_api':
      return {
        dependency: dep,
        configured: Boolean(env.ANALYTICS_API_KEY),
        reason: 'External social analytics API is not connected.',
      };
  }
}
