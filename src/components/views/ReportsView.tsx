import React, { useState } from 'react';
import { useSike } from '../../state/SikeContext';
import { DemoNoticeBanner } from '../common/UI';
import { SubAgentControlCard } from '../dashboard/SubAgentControlCard';

type Period = 'daily' | 'weekly' | 'monthly';

export const ReportsView: React.FC = () => {
  const { employees, tasks, approvals } = useSike();
  const [period, setPeriod] = useState<Period>('weekly');

  const multiplier = period === 'daily' ? 1 : period === 'weekly' ? 5 : 20;
  const barData = [
    { label: 'Research & Intel', val: 4 * multiplier, max: 24 * multiplier },
    { label: 'Creative & Scripts', val: 3 * multiplier, max: 24 * multiplier },
    { label: 'Production & QA', val: 2 * multiplier, max: 24 * multiplier },
    { label: 'Publishing Prep', val: 1 * multiplier, max: 24 * multiplier },
    { label: 'Engineering & Security', val: 3 * multiplier, max: 24 * multiplier },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="Reports section"
        className="glass-panel border rounded-xl p-5 flex flex-col gap-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-headline text-[22px] font-semibold text-on-surface">Reports</h1>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Sample operational summaries — demonstration figures only
            </p>
          </div>

          <div className="inline-flex rounded-lg border glass-inset p-0.5">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize border ${
                  period === p ? 'glass-nav-active text-on-surface' : 'text-on-surface-variant hover:text-on-surface border-transparent'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <DemoNoticeBanner text="All report numbers and chart bars are illustrative demonstration samples, not real telemetry or connected analytics." />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 items-stretch">
          <div className="glass-card border rounded-lg p-4">
            <span className="text-xs text-on-surface-variant block">Total Employees</span>
            <span className="font-headline text-2xl text-on-surface tabular-nums">{employees.length}</span>
          </div>
          <div className="glass-card border rounded-lg p-4">
            <span className="text-xs text-on-surface-variant block">Current Demo Tasks</span>
            <span className="font-headline text-2xl text-primary tabular-nums">{tasks.length}</span>
          </div>
          <div className="glass-card border rounded-lg p-4">
            <span className="text-xs text-on-surface-variant block">Approval History (Demo)</span>
            <span className="font-headline text-2xl text-secondary tabular-nums">{approvals.length}</span>
          </div>
          <div className="glass-card border rounded-lg p-4">
            <span className="text-xs text-on-surface-variant block">Spend (Prototype Budget)</span>
            <span className="font-headline text-2xl text-success tabular-nums">₹0.00</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 glass-card-static border rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-sm font-semibold text-on-surface capitalize">
                {period} Sample Task Breakdown (Demo)
              </h2>
              <span className="text-[11px] font-mono text-on-surface-variant">Illustrative units</span>
            </div>
            <div className="flex flex-col gap-3">
              {barData.map((row) => (
                <div key={row.label} className="flex flex-col gap-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-on-surface">{row.label}</span>
                    <span className="font-mono text-on-surface-variant tabular-nums">{row.val} demo items</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full glass-progress overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.round((row.val / row.max) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 glass-card-static border rounded-xl p-5 flex flex-col gap-3 text-xs">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              Summary Notes ({period})
            </h2>
            <p className="text-on-surface-variant leading-relaxed">
              This sample report summarizes local demonstration state across the 20 permanent employee roles. Real analytics require approved API connections in a future milestone.
            </p>
            <div className="p-3 rounded-lg glass-inset border flex justify-between">
              <span className="text-on-surface-variant">External integrations</span>
              <span className="font-mono text-on-surface">0 connected</span>
            </div>
            <div className="p-3 rounded-lg glass-inset border flex justify-between">
              <span className="text-on-surface-variant">Approved social stations</span>
              <span className="font-mono text-on-surface">5 (Not connected)</span>
            </div>
            <div className="p-3 rounded-lg glass-inset border flex justify-between">
              <span className="text-on-surface-variant">Budget cap compliance</span>
              <span className="font-mono text-success">₹0.00 / ₹0.00</span>
            </div>
          </div>
        </div>
      </section>

      {/* Separate block directly below the Reports section */}
      <SubAgentControlCard />
    </div>
  );
};
