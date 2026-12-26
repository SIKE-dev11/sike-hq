import React, { useState } from 'react';
import { FolderKanban, MessageSquare, Plus, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { DemoNoticeBanner, EmployeeAvatar, StatusLabel } from '../common/UI';

type ProfileTab = 'overview' | 'tasks' | 'activity' | 'communication' | 'skills' | 'tools' | 'deliverables';

export const EmployeeProfileDrawer: React.FC = () => {
  const {
    employees,
    selectedEmployeeCode,
    selectEmployee,
    openWorkspace,
    tasks,
    addTask,
    activities,
    messages,
    sendMessage,
  } = useSike();

  const [tab, setTab] = useState<ProfileTab>('overview');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [msgDraft, setMsgDraft] = useState('');

  if (!selectedEmployeeCode) return null;

  const idx = employees.findIndex((e) => e.employeeCode === selectedEmployeeCode);
  const emp = employees[idx];
  if (!emp) return null;

  const empTasks = tasks.filter((t) => t.assigneeCode === emp.employeeCode);
  const empActivity = activities.filter((a) => a.employeeCode === emp.employeeCode);
  const empMessages = messages.filter((m) => m.threadId === emp.employeeCode);

  const prevEmp = employees[(idx - 1 + employees.length) % employees.length];
  const nextEmp = employees[(idx + 1) % employees.length];

  const handleQuickTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    addTask({
      title: newTaskTitle,
      description: `Quick demonstration task assigned to ${emp.employeeCode} ${emp.role}.`,
      assigneeCode: emp.employeeCode,
      priority: 'Medium',
      category: emp.department,
      dueDate: '2026-12-30',
    });
    setNewTaskTitle('');
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgDraft.trim()) return;
    sendMessage(emp.employeeCode, msgDraft);
    setMsgDraft('');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-jet-black/65"
      role="dialog"
      aria-modal="true"
      aria-label={`${emp.employeeCode} ${emp.role} Profile`}
      onClick={(e) => {
        if (e.target === e.currentTarget) selectEmployee(null);
      }}
    >
      <aside className="w-full max-w-md h-full bg-surface-container border-l border-outline-variant flex flex-col">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-outline-variant bg-surface-container-low flex flex-col gap-3 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <EmployeeAvatar avatar={emp.avatar} code={emp.employeeCode} size="lg" />
              <div className="min-w-0">
                <span className="font-mono text-xs text-primary block">
                  {emp.employeeCode} · {emp.department}
                </span>
                <h2 className="font-headline text-base font-semibold text-on-surface truncate">
                  {emp.role}
                </h2>
                <div className="mt-1">
                  <StatusLabel status={emp.status} />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => selectEmployee(null)}
              aria-label="Close employee profile"
              className="w-8 h-8 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-on-surface-variant leading-relaxed">{emp.description}</p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openWorkspace(emp.employeeCode)}
              className="flex-1 h-9 px-3 rounded-md bg-primary text-on-primary text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-primary/90"
            >
              <FolderKanban className="w-3.5 h-3.5" />
              Open Workspace
            </button>
            <button
              type="button"
              onClick={() => setTab('communication')}
              className="h-9 px-3 rounded-md border border-outline-variant bg-surface-container text-xs font-medium text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container-high"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Message
            </button>
            <button
              type="button"
              onClick={() => selectEmployee(prevEmp.employeeCode)}
              aria-label={`Previous employee ${prevEmp.employeeCode}`}
              className="w-9 h-9 rounded-md border border-outline-variant bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => selectEmployee(nextEmp.employeeCode)}
              aria-label={`Next employee ${nextEmp.employeeCode}`}
              className="w-9 h-9 rounded-md border border-outline-variant bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Profile Tabs */}
        <div
          role="tablist"
          aria-label="Employee profile tabs"
          className="px-3 border-b border-outline-variant flex items-center gap-1 overflow-x-auto bg-surface-container-low shrink-0"
        >
          {emp.workspaceTabs.map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`px-2.5 py-2 text-xs font-medium capitalize border-b-2 whitespace-nowrap transition-colors ${
                tab === t
                  ? 'border-primary text-on-surface'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          <DemoNoticeBanner text="Demonstration profile data. No live AI execution is connected." />

          {tab === 'overview' && (
            <>
              <div>
                <h3 className="text-xs font-semibold text-on-surface mb-2">Responsibilities</h3>
                <ul className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
                  {emp.responsibilities.map((r) => (
                    <li
                      key={r}
                      className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant"
                    >
                      {r}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-on-surface mb-2">Permissions Summary</h3>
                <p className="text-xs text-on-surface-variant p-3 rounded bg-surface-container-low border border-outline-variant">
                  {emp.permissionsSummary}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-on-surface mb-2">
                  Assigned Demo Tasks ({empTasks.length})
                </h3>
                {empTasks.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">No demonstration tasks assigned yet.</p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {empTasks.map((t) => (
                      <div
                        key={t.id}
                        className="p-2.5 rounded bg-surface-container-low border border-outline-variant text-xs flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-primary">{t.id}</span>
                          <StatusLabel status={t.status} />
                        </div>
                        <span className="text-on-surface font-medium">{t.title}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'tasks' && (
            <div className="flex flex-col gap-3">
              <form onSubmit={handleQuickTask} className="flex gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Create demo task..."
                  className="flex-1 h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-xs text-on-surface"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded bg-primary text-on-primary text-xs font-medium inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </form>
              {empTasks.length === 0 ? (
                <p className="text-xs text-on-surface-variant">No tasks assigned to {emp.employeeCode}.</p>
              ) : (
                empTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-primary">{t.id} · {t.priority}</span>
                      <StatusLabel status={t.status} />
                    </div>
                    <p className="text-xs font-medium text-on-surface">{t.title}</p>
                    <p className="text-[11px] text-on-surface-variant">{t.description}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'activity' && (
            <div className="flex flex-col gap-2">
              {empActivity.length === 0 ? (
                <p className="text-xs text-on-surface-variant">No sample activity logged for {emp.employeeCode}.</p>
              ) : (
                empActivity.map((a) => (
                  <div
                    key={a.id}
                    className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-on-surface">{a.summary}</span>
                      <span className="font-mono text-[11px] text-on-surface-variant shrink-0">{a.timestamp}</span>
                    </div>
                    <p className="text-[11px] text-on-surface-variant">{a.detail}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'communication' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2 max-h-[280px] overflow-y-auto">
                {empMessages.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">
                    No demonstration messages yet. Send a sample message below.
                  </p>
                ) : (
                  empMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-2.5 rounded border text-xs ${
                        m.sender === 'Owner'
                          ? 'bg-primary-container/30 border-primary/40 ml-6'
                          : 'bg-surface-container-low border-outline-variant mr-6'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-variant mb-1">
                        <span className="font-medium text-on-surface">{m.sender}</span>
                        <span className="font-mono">{m.timestamp}</span>
                      </div>
                      <p className="text-on-surface leading-relaxed">{m.text}</p>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input
                  type="text"
                  value={msgDraft}
                  onChange={(e) => setMsgDraft(e.target.value)}
                  placeholder={`Send demo message to ${emp.employeeCode}...`}
                  className="flex-1 h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-xs text-on-surface"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded bg-primary text-on-primary text-xs font-medium"
                >
                  Send
                </button>
              </form>
            </div>
          )}

          {tab === 'skills' && (
            <div className="flex flex-col gap-2">
              {emp.skills.map((s) => (
                <div
                  key={s}
                  className="px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-xs text-on-surface"
                >
                  {s}
                </div>
              ))}
            </div>
          )}

          {tab === 'tools' && (
            <div className="flex flex-col gap-2">
              {emp.tools.map((tool) => (
                <div
                  key={tool.name}
                  className="p-3 rounded bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-medium text-on-surface">{tool.name}</p>
                    <p className="text-[11px] text-on-surface-variant">{tool.category}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded border border-outline-variant bg-surface-container-high text-[11px] text-on-surface-variant">
                    {tool.status}
                  </span>
                </div>
              ))}
              <p className="text-[11px] text-on-surface-variant mt-1">
                No API keys or OAuth credentials are requested or stored in this frontend build.
              </p>
            </div>
          )}

          {tab === 'deliverables' && (
            <div className="flex flex-col gap-2">
              {emp.deliverables.map((d) => (
                <div
                  key={d.id}
                  className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-on-surface">{d.title}</span>
                    <StatusLabel status={d.status} />
                  </div>
                  <p className="text-[11px] font-mono text-on-surface-variant">
                    {d.version} · {d.updatedAt}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
