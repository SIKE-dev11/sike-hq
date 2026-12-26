import React, { useState } from 'react';
import { useSike } from '../../state/SikeContext';
import { StatusLabel } from '../common/UI';

/**
 * Inner Sub-Agent Control Centre body so it can render cleanly inside the
 * Dashboard fixed grid panel AND inside the standalone card below Reports.
 */
export const SubAgentControlContent: React.FC = () => {
  const {
    employees,
    subAgents,
    updateSubAgentStatus,
    removeSubAgent,
    compactDensity,
  } = useSike();

  const [expandedSubEmp, setExpandedSubEmp] = useState<string | null>('E09');

  const pad = compactDensity ? 'p-3' : 'p-4';
  const working = subAgents.filter((s) => s.status === 'Working — demo').length;
  const pending = subAgents.filter((s) => s.status === 'Awaiting approval — demo').length;
  const paused = subAgents.filter((s) => s.status === 'Paused — demo').length;

  return (
    <div className={`${pad} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
        <span>
          Max 3 optional sub-agents per primary employee · Demonstration only · Owner approval mandatory
        </span>
        <span className="font-mono text-on-surface tabular-nums">
          {subAgents.length} Total · {working} Working · {pending} Pending · {paused} Paused
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
        {['E09', 'E06', 'E02'].map((code) => {
          const parent = employees.find((e) => e.employeeCode === code);
          const list = subAgents.filter((s) => s.parentCode === code);
          const isOpen = expandedSubEmp === code;
          return (
            <div
              key={code}
              className="glass-card-static border rounded-lg p-3.5 flex flex-col gap-2.5"
            >
              <button
                type="button"
                onClick={() => setExpandedSubEmp(isOpen ? null : code)}
                className="flex items-center justify-between text-left"
              >
                <span className="text-xs font-semibold text-on-surface">
                  {code} · {parent?.role}
                </span>
                <span className="font-mono text-[11px] text-primary tabular-nums">
                  {list.length}/3
                </span>
              </button>
              {list.map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-lg glass-inset border flex flex-col gap-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-on-surface truncate">{s.name}</span>
                    <span className="font-mono text-on-surface-variant shrink-0">{s.id}</span>
                  </div>
                  <p className="text-on-surface-variant">
                    {s.task} · {s.estimatedCost}
                  </p>
                  <StatusLabel status={s.status} />
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {s.status === 'Awaiting approval — demo' && (
                      <button
                        type="button"
                        onClick={() => updateSubAgentStatus(s.id, 'Working — demo')}
                        className="px-2 py-0.5 rounded bg-primary text-on-primary font-medium"
                      >
                        Approve demo
                      </button>
                    )}
                    {s.status === 'Working — demo' && (
                      <button
                        type="button"
                        onClick={() => updateSubAgentStatus(s.id, 'Paused — demo')}
                        className="px-2 py-0.5 rounded border border-outline-variant bg-surface-container-high text-on-surface"
                      >
                        Pause
                      </button>
                    )}
                    {s.status === 'Paused — demo' && (
                      <button
                        type="button"
                        onClick={() => updateSubAgentStatus(s.id, 'Working — demo')}
                        className="px-2 py-0.5 rounded bg-primary text-on-primary font-medium"
                      >
                        Resume
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeSubAgent(s.id)}
                      className="px-2 py-0.5 rounded border border-outline-variant text-error hover:bg-error-container/40"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              {list.length === 0 && (
                <p className="text-[11px] text-on-surface-variant">No demo sub-agents listed.</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Standalone Sub-Agent Control Centre card rendered as a separate block directly
 * below the Reports section (never merged inside the Reports block).
 */
export const SubAgentControlCard: React.FC = () => {
  return (
    <section
      aria-label="Sub-Agent Control Centre"
      className="glass-panel border rounded-xl overflow-hidden"
    >
      <div className="px-4 py-2.5 border-b glass-header flex items-center justify-between gap-2">
        <h2 className="font-headline text-[13px] font-semibold text-on-surface">
          Sub-Agent Control Centre
        </h2>
        <span className="font-mono text-[11px] text-on-surface-variant">
          Demo
        </span>
      </div>
      <SubAgentControlContent />
    </section>
  );
};
