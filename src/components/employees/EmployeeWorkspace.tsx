import React, { useState } from 'react';
import { ArrowLeft, Plus, Send } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { DemoTask } from '../../types/sike';
import { DemoNoticeBanner, EmployeeAvatar, EmptyState, StatusLabel } from '../common/UI';

type WorkspaceTab =
  | 'overview'
  | 'tasks'
  | 'communication'
  | 'deliverables'
  | 'skills'
  | 'tools'
  | 'activity';

const STATUS_OPTIONS: DemoTask['status'][] = [
  'Backlog',
  'Pending',
  'In Progress — demo',
  'In Review — demo',
  'Blocked — demo',
  'Completed — demo',
  'Paused — demo',
];

export const EmployeeWorkspace: React.FC = () => {
  const {
    employees,
    workspaceEmployeeCode,
    closeWorkspace,
    tasks,
    addTask,
    updateTaskStatus,
    activities,
    messages,
    sendMessage,
  } = useSike();

  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [msgText, setMsgText] = useState('');

  const emp = employees.find((e) => e.employeeCode === workspaceEmployeeCode);
  if (!emp) return null;

  const empTasks = tasks.filter((t) => t.assigneeCode === emp.employeeCode);
  const empActivity = activities.filter((a) => a.employeeCode === emp.employeeCode);
  const empMessages = messages.filter((m) => m.threadId === emp.employeeCode);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    addTask({
      title: taskTitle,
      description: taskDesc,
      assigneeCode: emp.employeeCode,
      priority: 'Medium',
      category: emp.department,
      dueDate: '2026-12-31',
    });
    setTaskTitle('');
    setTaskDesc('');
  };

  const handleSendMsg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    sendMessage(emp.employeeCode, msgText);
    setMsgText('');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Workspace Header */}
      <div className="bg-surface-container border border-outline-variant rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={closeWorkspace}
            className="h-9 px-3 rounded-md border border-outline-variant bg-surface-container-low hover:bg-surface-container-high text-xs text-on-surface inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <EmployeeAvatar avatar={emp.avatar} code={emp.employeeCode} size="lg" />
          <div className="min-w-0">
            <span className="font-mono text-xs text-primary">
              {emp.employeeCode} · {emp.department} Workspace
            </span>
            <h1 className="font-headline text-lg font-semibold text-on-surface truncate">
              {emp.role}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusLabel status={emp.status} />
          <button
            type="button"
            onClick={closeWorkspace}
            className="h-9 px-3 rounded-md border border-outline-variant bg-surface-container-high text-xs font-medium text-on-surface"
          >
            Close Workspace
          </button>
        </div>
      </div>

      <DemoNoticeBanner />

      {/* Workspace Tabs */}
      <div
        role="tablist"
        aria-label="Employee workspace sections"
        className="flex items-center gap-1 overflow-x-auto border-b border-outline-variant"
      >
        {emp.workspaceTabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-xs font-medium capitalize border-b-2 whitespace-nowrap transition-colors ${
              tab === t
                ? 'border-primary text-on-surface'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Section Bodies */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4">
            <div>
              <h2 className="font-headline text-sm font-semibold text-on-surface mb-1">Role Summary</h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">{emp.description}</p>
            </div>
            <div>
              <h3 className="font-headline text-sm font-semibold text-on-surface mb-2">Responsibilities</h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-on-surface-variant">
                {emp.responsibilities.map((r) => (
                  <li key={r} className="px-3 py-2 rounded bg-surface-container-low border border-outline-variant">
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4">
            <div>
              <h2 className="font-headline text-sm font-semibold text-on-surface mb-2">Workspace Metrics (Demo)</h2>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="text-[11px] text-on-surface-variant block">Demo tasks</span>
                  <span className="font-headline text-xl text-on-surface tabular-nums">{empTasks.length}</span>
                </div>
                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="text-[11px] text-on-surface-variant block">Deliverables</span>
                  <span className="font-headline text-xl text-on-surface tabular-nums">{emp.deliverables.length}</span>
                </div>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-on-surface mb-1">Permissions Summary</h3>
              <p className="text-xs text-on-surface-variant p-3 rounded bg-surface-container-low border border-outline-variant">
                {emp.permissionsSummary}
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'tasks' && (
        <div className="flex flex-col gap-4">
          <form
            onSubmit={handleCreateTask}
            className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder={`New demo task for ${emp.employeeCode}...`}
              className="flex-1 h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-xs text-on-surface"
            />
            <input
              type="text"
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Optional description"
              className="flex-1 h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-xs text-on-surface"
            />
            <button
              type="submit"
              className="h-9 px-4 rounded bg-primary text-on-primary text-xs font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Create demo task
            </button>
          </form>

          {empTasks.length === 0 ? (
            <EmptyState
              title="No assigned tasks"
              description={`Create a demonstration task above for ${emp.employeeCode} ${emp.role}.`}
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {empTasks.map((t) => (
                <div
                  key={t.id}
                  className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs font-mono text-primary mb-0.5">
                      <span>{t.id}</span>
                      <span className="text-on-surface-variant">· Priority: {t.priority} · Due {t.dueDate}</span>
                    </div>
                    <p className="text-sm font-medium text-on-surface">{t.title}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{t.description}</p>
                  </div>
                  <select
                    aria-label={`Change status for ${t.id}`}
                    value={t.status}
                    onChange={(e) => updateTaskStatus(t.id, e.target.value as DemoTask['status'])}
                    className="h-9 px-2.5 rounded border border-outline-variant bg-surface-container-low text-xs text-on-surface"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'communication' && (
        <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto pr-1">
            {empMessages.length === 0 ? (
              <EmptyState
                title="No sample messages yet"
                description="Send a demonstration message below to test local conversation state."
              />
            ) : (
              empMessages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-md border text-sm max-w-2xl ${
                    m.sender === 'Owner'
                      ? 'bg-primary-container/30 border-primary/40 self-end'
                      : 'bg-surface-container-low border-outline-variant self-start'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 text-[11px] text-on-surface-variant mb-1">
                    <span className="font-medium text-on-surface">{m.sender}</span>
                    <span className="font-mono">{m.timestamp}</span>
                  </div>
                  <p className="text-xs text-on-surface leading-relaxed">{m.text}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendMsg} className="flex gap-2">
            <input
              type="text"
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder={`Message ${emp.employeeCode} ${emp.role} (simulated locally)...`}
              className="flex-1 h-10 px-3 rounded border border-outline-variant bg-surface-container-low text-sm text-on-surface"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded bg-primary text-on-primary text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      )}

      {tab === 'deliverables' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {emp.deliverables.map((d) => (
            <div
              key={d.id}
              className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline text-sm font-semibold text-on-surface">{d.title}</span>
                <StatusLabel status={d.status} />
              </div>
              <p className="font-mono text-xs text-on-surface-variant">
                Version {d.version} · Updated {d.updatedAt}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'skills' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {emp.skills.map((s) => (
            <div
              key={s}
              className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1"
            >
              <span className="font-headline text-sm font-semibold text-on-surface">{s}</span>
              <span className="text-xs text-on-surface-variant">Sample assigned capability</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'tools' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {emp.tools.map((tool) => (
            <div
              key={tool.name}
              className="bg-surface-container border border-outline-variant rounded-md p-4 flex items-center justify-between gap-3"
            >
              <div>
                <h3 className="text-sm font-medium text-on-surface">{tool.name}</h3>
                <p className="text-xs text-on-surface-variant">{tool.category}</p>
              </div>
              <span className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-high text-xs text-on-surface-variant">
                {tool.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'activity' && (
        <div className="bg-surface-container border border-outline-variant rounded-md divide-y divide-outline-variant">
          {empActivity.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No activity entries"
                description={`No demonstration timeline entries recorded for ${emp.employeeCode} yet.`}
              />
            </div>
          ) : (
            empActivity.map((a) => (
              <div key={a.id} className="p-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-on-surface">{a.summary}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{a.detail}</p>
                </div>
                <span className="font-mono text-xs text-on-surface-variant shrink-0">{a.timestamp}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
