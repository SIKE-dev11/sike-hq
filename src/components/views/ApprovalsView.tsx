import React, { useState } from 'react';
import { Film, ShieldAlert } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { DemoApproval } from '../../types/sike';
import { EmptyState, ModalShell, StatusLabel } from '../common/UI';

export const ApprovalsView: React.FC = () => {
  const { approvals, updateApprovalStatus, employees, selectEmployee } = useSike();
  const [filter, setFilter] = useState<'All' | DemoApproval['status']>('All');
  const [inspectItem, setInspectItem] = useState<DemoApproval | null>(null);

  const list = approvals.filter((a) => filter === 'All' || a.status === filter);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            Approvals
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
            {approvals.filter((a) => a.status === 'Pending — demo').length} pending demonstration requests
          </p>
        </div>

        <select
          aria-label="Filter approvals"
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'All' | DemoApproval['status'])}
          className="h-9 px-3 rounded border border-outline-variant bg-surface-container text-xs text-on-surface"
        >
          <option value="All">All statuses</option>
          <option value="Pending — demo">Pending — demo</option>
          <option value="Approved — demo">Approved — demo</option>
          <option value="Changes requested — demo">Changes requested — demo</option>
          <option value="Rejected — demo">Rejected — demo</option>
        </select>
      </div>

      <div className="p-3 rounded-md border border-warning/35 bg-warning-container/20 flex items-center gap-2.5 text-xs text-on-warning-container">
        <ShieldAlert className="w-4 h-4 shrink-0 text-warning" />
        <span>This is a demonstration approval queue. No external action or publishing will be executed.</span>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="No approval items match"
          description="Switch the filter to see other demonstration approval requests."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {list.map((apr) => {
            const emp = employees.find((e) => e.employeeCode === apr.requestingEmployeeCode);
            return (
              <article
                key={apr.id}
                className="glass-panel glass-card border rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-primary">
                        {apr.id} · {apr.type} · {apr.version}
                      </span>
                      <h2 className="font-headline text-sm font-semibold text-on-surface mt-0.5">
                        {apr.title}
                      </h2>
                    </div>
                    <StatusLabel status={apr.status} />
                  </div>

                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    {apr.description}
                  </p>

                  {apr.type === 'Video package' && (
                    <div className="p-3 rounded-lg border glass-inset flex gap-3">
                      <div className="w-24 h-16 rounded-md bg-[#181942]/80 border border-[#3a407a]/80 flex flex-col items-center justify-center shrink-0 text-[10px] text-on-surface-variant">
                        <Film className="w-4 h-4 text-primary mb-0.5" />
                        <span>Sample Thumb</span>
                      </div>
                      <div className="min-w-0 text-xs">
                        <p className="font-medium text-on-surface truncate">
                          {apr.sampleTitle}
                        </p>
                        <p className="text-[11px] text-on-surface-variant line-clamp-2 mt-0.5">
                          {apr.sampleDescription}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 text-[11px] text-on-surface-variant">
                    <div>
                      <span className="block text-on-surface-variant">Requested by</span>
                      <button
                        type="button"
                        onClick={() => selectEmployee(apr.requestingEmployeeCode)}
                        className="text-on-surface hover:text-primary font-medium"
                      >
                        {apr.requestingEmployeeCode} {emp ? `· ${emp.role}` : ''}
                      </button>
                    </div>
                    <div>
                      <span className="block text-on-surface-variant">Destination</span>
                      <span className="text-on-surface">{apr.destination}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateApprovalStatus(apr.id, 'Approved — demo')}
                    className="px-3 py-1.5 rounded-lg glass-btn-primary text-on-primary text-xs font-medium hover:brightness-110 transition"
                  >
                    Approve demo
                  </button>
                  <button
                    type="button"
                    onClick={() => updateApprovalStatus(apr.id, 'Changes requested — demo')}
                    className="px-3 py-1.5 rounded-lg border glass-card-static text-on-surface text-xs hover:border-primary/50 transition-colors"
                  >
                    Request changes
                  </button>
                  <button
                    type="button"
                    onClick={() => updateApprovalStatus(apr.id, 'Rejected — demo')}
                    className="px-3 py-1.5 rounded-lg border glass-inset text-error text-xs hover:bg-error-container/30 transition-colors"
                  >
                    Reject demo
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectItem(apr)}
                    className="ml-auto text-xs text-primary hover:underline"
                  >
                    View details
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ModalShell
        open={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        title={inspectItem?.title ?? 'Approval details'}
        subtitle={`${inspectItem?.id ?? ''} · ${inspectItem?.date ?? ''} · Demonstration only`}
      >
        {inspectItem && (
          <div className="flex flex-col gap-3 text-xs text-on-surface-variant">
            <p className="text-on-surface">{inspectItem.description}</p>
            <div className="grid grid-cols-2 gap-2 p-3 rounded bg-surface-container-low border border-outline-variant">
              <div><strong className="text-on-surface block">Type</strong>{inspectItem.type}</div>
              <div><strong className="text-on-surface block">Version</strong>{inspectItem.version}</div>
              <div><strong className="text-on-surface block">Destination</strong>{inspectItem.destination}</div>
              <div><strong className="text-on-surface block">Status</strong>{inspectItem.status}</div>
            </div>
            <p className="text-warning">
              This is a demonstration approval. No external action will be executed.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="px-4 py-2 rounded bg-primary text-on-primary font-medium"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
};
