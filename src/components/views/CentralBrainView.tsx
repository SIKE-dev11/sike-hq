import React, { useState } from 'react';
import { Send, ArrowRight } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { DemoNoticeBanner, StatusLabel } from '../common/UI';

const EXAMPLE_COMMANDS = [
  'Prepare a weekly content plan.',
  'Ask Trend Scout to review sample topics.',
  'Create a demonstration video workflow.',
  'Show blocked demonstration tasks.',
  'Summarize the current sample company activity.',
];

export const CentralBrainView: React.FC = () => {
  const {
    employees,
    tasks,
    approvals,
    activities,
    messages,
    sendMessage,
    selectEmployee,
    setActiveView,
  } = useSike();

  const [command, setCommand] = useState('');
  const [createTask, setCreateTask] = useState(false);

  const brainMessages = messages.filter((m) => m.threadId === 'brain');
  const pendingApprovals = approvals.filter((a) => a.status === 'Pending — demo');
  const blockedTasks = tasks.filter((t) => t.status === 'Blocked — demo');

  const submitCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;
    sendMessage('brain', command, createTask);
    setCommand('');
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            Central Brain
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Simulated coordination and command interface · Frontend only
          </p>
        </div>
        <button
          type="button"
          onClick={() => selectEmployee('E18')}
          className="h-9 px-3 rounded-md border border-outline-variant bg-surface-container text-xs text-on-surface hover:border-primary"
        >
          Inspect E18 Knowledge Manager
        </button>
      </div>

      <DemoNoticeBanner text="Commands entered here are simulated locally and update demonstration state only. No AI model, backend workflow, or external API is executed." />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 cols: Command Composer & Conversation */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          <div className="glass-panel border rounded-xl p-5 flex flex-col gap-3.5">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              Command Composer (Simulated)
            </h2>
            <div className="flex flex-col gap-2 max-h-[280px] overflow-y-auto pr-1">
              {brainMessages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-lg border text-xs ${
                    m.sender === 'Owner'
                      ? 'bg-primary-container/35 border-primary/40 ml-8'
                      : 'glass-inset mr-8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-variant mb-1">
                    <span className="font-medium text-on-surface">{m.sender}</span>
                    <span className="font-mono">{m.timestamp}</span>
                  </div>
                  <p className="text-on-surface leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={submitCommand} className="flex flex-col gap-2.5 pt-2 border-t border-white/[0.08]">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={command}
                  onChange={(e) => setCommand(e.target.value)}
                  placeholder="Ask SIKE to organize a task… (demo simulation)"
                  className="flex-1 h-10 px-3 rounded-lg border glass-inset text-sm text-on-surface placeholder-on-surface-variant focus:border-primary"
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-lg glass-btn-primary text-on-primary text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:brightness-110 transition"
                >
                  <Send className="w-3.5 h-3.5" /> Run Demo
                </button>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer w-fit">
                <input
                  type="checkbox"
                  checked={createTask}
                  onChange={(e) => setCreateTask(e.target.checked)}
                  className="rounded border-outline-variant bg-surface-container-low text-primary"
                />
                Also log suggested item as a local demo task (assigned to E01)
              </label>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_COMMANDS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setCommand(ex)}
                  className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-low hover:bg-surface-container-high text-[11px] text-on-surface-variant hover:text-on-surface transition-colors text-left"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {/* Workflow Dependency Summary */}
          <div className="glass-panel border rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-sm font-semibold text-on-surface">
                Sample Content Pipeline Dependencies
              </h2>
              <button
                type="button"
                onClick={() => setActiveView('tasks')}
                className="text-xs text-primary hover:underline"
              >
                Manage tasks
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-center text-xs">
              {[
                { code: 'E02', label: 'Trend Scout', task: 'TSK-102' },
                { code: 'E05', label: 'Hook Generator', task: 'TSK-103' },
                { code: 'E06', label: 'Script Writer', task: 'TSK-104' },
                { code: 'E07', label: 'Metadata & SEO', task: 'TSK-105' },
                { code: 'E10', label: 'Video QA', task: 'TSK-106' },
              ].map((step, i, arr) => (
                <div key={step.code} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectEmployee(step.code)}
                    className="flex-1 p-2.5 rounded-lg glass-card border text-left"
                  >
                    <span className="font-mono text-[11px] text-primary block">{step.code} · {step.task}</span>
                    <span className="font-medium text-on-surface block truncate">{step.label}</span>
                  </button>
                  {i < arr.length - 1 && (
                    <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant shrink-0 hidden sm:block" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 4 cols: Summary, Knowledge & Pending Decisions */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          <div className="glass-panel border rounded-xl p-5 flex flex-col gap-2.5 text-xs">
            <h2 className="font-headline text-sm font-semibold text-on-surface">Company Snapshot (Demo)</h2>
            <div className="flex justify-between py-1.5 border-b border-white/[0.07]">
              <span className="text-on-surface-variant">Permanent employees</span>
              <span className="font-mono text-on-surface tabular-nums">{employees.length}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/[0.07]">
              <span className="text-on-surface-variant">Total demo tasks</span>
              <span className="font-mono text-on-surface tabular-nums">{tasks.length}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/[0.07]">
              <span className="text-on-surface-variant">Blocked demo tasks</span>
              <span className="font-mono text-error tabular-nums">{blockedTasks.length}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-on-surface-variant">Pending approvals</span>
              <span className="font-mono text-secondary tabular-nums">{pendingApprovals.length}</span>
            </div>
          </div>

          <div className="glass-panel border rounded-xl p-5 flex flex-col gap-2.5">
            <h2 className="font-headline text-sm font-semibold text-on-surface">Knowledge Summary</h2>
            <ul className="flex flex-col gap-2 text-xs text-on-surface-variant">
              <li className="p-2.5 rounded-lg glass-inset border">
                Frontend-only scope active — zero database, auth, or live AI providers connected.
              </li>
              <li className="p-2.5 rounded-lg glass-inset border">
                Social Media Server Room tracks exactly 5 platforms: YouTube, Instagram, TikTok, Facebook, X.
              </li>
              <li className="p-2.5 rounded-lg glass-inset border">
                Budget target locked at ₹0 with owner approvals mandatory for external actions.
              </li>
            </ul>
          </div>

          <div className="glass-panel border rounded-xl p-5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-sm font-semibold text-on-surface">Recent Activity (Demo)</h2>
              <button type="button" onClick={() => setActiveView('activity')} className="text-xs text-primary hover:underline">
                All
              </button>
            </div>
            {activities.slice(0, 3).map((a) => (
              <div key={a.id} className="p-2.5 rounded-lg glass-card-static border text-xs flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-primary">{a.employeeCode}</span>
                  <StatusLabel status={a.status} />
                </div>
                <p className="text-on-surface">{a.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
