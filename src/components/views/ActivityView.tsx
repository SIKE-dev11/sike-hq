import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { DemoActivity } from '../../types/sike';
import { DemoNoticeBanner, EmptyState, StatusLabel } from '../common/UI';

export const ActivityView: React.FC = () => {
  const { activities, employees, selectEmployee } = useSike();
  const [search, setSearch] = useState('');
  const [empFilter, setEmpFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<'All' | DemoActivity['type']>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (empFilter !== 'All' && a.employeeCode !== empFilter) return false;
      if (typeFilter !== 'All' && a.type !== typeFilter) return false;
      if (!q) return true;
      return (
        a.summary.toLowerCase().includes(q) ||
        a.detail.toLowerCase().includes(q) ||
        a.employeeCode.toLowerCase().includes(q)
      );
    });
  }, [activities, search, empFilter, typeFilter]);

  const groups = ['Today (Demo)', 'Yesterday (Demo)', 'Earlier (Demo)'] as const;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Activity</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Company-wide simulated demonstration timeline
        </p>
      </div>

      <DemoNoticeBanner text="All timeline entries are fictional demonstration events — no real employee execution occurred." />

      <div className="flex flex-wrap items-center gap-2.5 glass-panel border rounded-xl p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search demonstration activity..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border glass-inset text-xs text-on-surface"
          />
        </div>
        <select
          aria-label="Filter activity by employee"
          value={empFilter}
          onChange={(e) => setEmpFilter(e.target.value)}
          className="h-9 px-3 rounded-lg border glass-inset text-xs text-on-surface"
        >
          <option value="All">All employees</option>
          {employees.map((e) => (
            <option key={e.employeeCode} value={e.employeeCode}>{e.employeeCode} — {e.role}</option>
          ))}
        </select>
        <select
          aria-label="Filter activity by type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'All' | DemoActivity['type'])}
          className="h-9 px-3 rounded-lg border glass-inset text-xs text-on-surface"
        >
          <option value="All">All types</option>
          <option value="task">Task</option>
          <option value="review">Review</option>
          <option value="coordination">Coordination</option>
          <option value="knowledge">Knowledge</option>
          <option value="communication">Communication</option>
          <option value="system">System</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No matching activity" description="Clear filters to see the full sample timeline." />
      ) : (
        <div className="flex flex-col gap-4">
          {groups.map((grp) => {
            const items = filtered.filter((a) => a.dateGroup === grp);
            if (items.length === 0) return null;
            return (
              <section key={grp} className="glass-panel border rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b glass-header text-xs font-semibold text-on-surface-variant">
                  {grp}
                </div>
                <div className="divide-y divide-white/[0.07]">
                  {items.map((a) => (
                    <div key={a.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <button
                            type="button"
                            onClick={() => selectEmployee(a.employeeCode)}
                            className="font-mono text-xs text-primary hover:underline"
                          >
                            {a.employeeCode}
                          </button>
                          <span className="text-xs font-medium text-on-surface">{a.summary}</span>
                          <StatusLabel status={a.status} />
                        </div>
                        <p className="text-xs text-on-surface-variant">{a.detail}</p>
                      </div>
                      <span className="font-mono text-[11px] text-on-surface-variant tabular-nums shrink-0">
                        {a.timestamp}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
