import React, { useMemo, useState } from 'react';
import { Search, ArrowRight } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { ModalShell } from '../common/UI';
import { NavView } from '../../types/sike';

export const CommandBarModal: React.FC = () => {
  const {
    commandModalOpen,
    setCommandModalOpen,
    employees,
    selectEmployee,
    setActiveView,
    sendMessage,
  } = useSike();

  const [query, setQuery] = useState('');

  const quickNav: { id: NavView; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard Overview' },
    { id: 'office', label: 'SIKE AI Office' },
    { id: 'brain', label: 'Central Brain' },
    { id: 'employees', label: 'Employees Directory (20)' },
    { id: 'tasks', label: 'Tasks Management' },
    { id: 'approvals', label: 'Approvals Queue' },
    { id: 'activity', label: 'Activity Timeline' },
    { id: 'reports', label: 'Reports' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'settings', label: 'Settings' },
  ];

  const matchedEmps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return employees.slice(0, 5);
    return employees.filter(
      (e) =>
        e.employeeCode.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [employees, query]);

  const matchedNav = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return quickNav.slice(0, 5);
    return quickNav.filter((n) => n.label.toLowerCase().includes(q));
  }, [query]);

  const runSimulatedCommand = () => {
    if (!query.trim()) return;
    sendMessage('brain', query.trim());
    setCommandModalOpen(false);
    setActiveView('brain');
    setQuery('');
  };

  return (
    <ModalShell
      open={commandModalOpen}
      onClose={() => setCommandModalOpen(false)}
      title="Quick Search & Command"
      subtitle="Navigate views, jump to any of the 20 employees, or send a simulated Central Brain command."
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col gap-4">
        <div className="relative">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                e.preventDefault();
                runSimulatedCommand();
              }
            }}
            placeholder="Search E01..E20, pages, or type a demo command..."
            className="w-full h-10 pl-9 pr-3 rounded-md border border-outline-variant bg-surface-container-low text-sm text-on-surface focus:border-primary"
          />
        </div>

        {query.trim() && (
          <button
            type="button"
            onClick={runSimulatedCommand}
            className="w-full px-3 py-2.5 rounded-md border border-primary/40 bg-primary-container/25 hover:bg-primary-container/40 text-xs text-on-surface flex items-center justify-between gap-2"
          >
            <span className="truncate">Simulate Central Brain command: “{query.trim()}”</span>
            <ArrowRight className="w-3.5 h-3.5 text-primary shrink-0" />
          </button>
        )}

        <div>
          <p className="text-[11px] font-semibold text-on-surface-variant mb-1.5">Views</p>
          <div className="flex flex-col gap-1">
            {matchedNav.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  setActiveView(n.id);
                  setCommandModalOpen(false);
                }}
                className="w-full px-3 py-2 rounded text-left text-xs text-on-surface hover:bg-surface-container-high flex items-center justify-between"
              >
                <span>{n.label}</span>
                <ArrowRight className="w-3 h-3 text-on-surface-variant" />
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[11px] font-semibold text-on-surface-variant mb-1.5">Employees</p>
          <div className="flex flex-col gap-1">
            {matchedEmps.map((e) => (
              <button
                key={e.employeeCode}
                type="button"
                onClick={() => {
                  selectEmployee(e.employeeCode);
                  setCommandModalOpen(false);
                }}
                className="w-full px-3 py-2 rounded text-left text-xs text-on-surface hover:bg-surface-container-high flex items-center justify-between"
              >
                <span>
                  <span className="font-mono text-primary mr-2">{e.employeeCode}</span>
                  {e.role}
                </span>
                <span className="text-[11px] text-on-surface-variant">{e.department}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
