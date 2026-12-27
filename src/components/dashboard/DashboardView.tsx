import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Columns2,
  GripVertical,
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { DashboardPanelId } from '../../types/sike';
import { DashboardPanelContent } from './DashboardPanels';
import { EmptyState } from '../common/UI';
import { DeferredViewportBlock, ViewSkeleton } from '../common/LazyPrimitives';
import { formatCompactNumber, HANDLE_ANALYTICS_DATA } from '../../data/handleAnalytics';
import { CircularGauge, PerformanceLineChart } from '../analytics/AnalyticsCharts';

export const DashboardView: React.FC = () => {
  const {
    panels,
    preset,
    applyPreset,
    togglePanelVisibility,
    togglePanelMinimized,
    togglePanelWidth,
    movePanel,
    reorderPanels,
    maximizedPanelId,
    setMaximizedPanelId,
    setManagePanelsOpen,
    resetPanels,
    employees,
    tasks,
    approvals,
    selectEmployee,
    setActiveView,
  } = useSike();

  const [draggedId, setDraggedId] = useState<DashboardPanelId | null>(null);
  const [dragOverId, setDragOverId] = useState<DashboardPanelId | null>(null);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickOpen, setQuickOpen] = useState(false);

  const quickResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    const empMatches = employees
      .filter(
        (e) =>
          e.employeeCode.toLowerCase().includes(q) ||
          e.role.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((e) => ({
        key: `emp-${e.employeeCode}`,
        label: `${e.employeeCode} · ${e.role}`,
        sub: 'Focus in 3D Office',
        onSelect: () => {
          selectEmployee(e.employeeCode);
          setActiveView('office');
        },
      }));
    const taskMatches = tasks
      .filter((t) => t.title.toLowerCase().includes(q) || t.assigneeCode.toLowerCase().includes(q))
      .slice(0, 3)
      .map((t) => ({
        key: `task-${t.id}`,
        label: t.title,
        sub: `Task · ${t.assigneeCode}`,
        onSelect: () => setActiveView('tasks'),
      }));
    const appMatches = approvals
      .filter((a) => a.title.toLowerCase().includes(q))
      .slice(0, 2)
      .map((a) => ({
        key: `app-${a.id}`,
        label: a.title,
        sub: 'Approval Queue',
        onSelect: () => setActiveView('approvals'),
      }));
    return [...empMatches, ...taskMatches, ...appMatches];
  }, [quickQuery, employees, tasks, approvals, selectEmployee, setActiveView]);

  const visiblePanels = [...panels]
    .sort((a, b) => a.order - b.order)
    .filter((p) => p.visible);

  const maximizedPanel = maximizedPanelId
    ? visiblePanels.find((p) => p.id === maximizedPanelId)
    : null;

  if (maximizedPanel) {
    return (
      <div className="flex flex-col gap-3">
        <div className="glass-panel border border-primary/50 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b glass-header flex items-center justify-between gap-2">
            <h2 className="font-headline text-sm font-semibold text-on-surface">
              {maximizedPanel.title}
            </h2>
            <button
              type="button"
              onClick={() => setMaximizedPanelId(null)}
              className="h-8 px-3 rounded-lg border glass-card-static hover:border-primary/40 text-xs text-on-surface inline-flex items-center gap-1.5 transition-colors"
            >
              <Minimize2 className="w-3.5 h-3.5" /> Restore grid
            </button>
          </div>
          <DashboardPanelContent panelId={maximizedPanel.id} />
        </div>
      </div>
    );
  }

  const reportsPanel = visiblePanels.find((p) => p.id === 'reports') ?? null;
  const subAgentsPanel = visiblePanels.find((p) => p.id === 'subagents') ?? null;
  const gridPanels = visiblePanels.filter((p) => p.id !== 'reports' && p.id !== 'subagents');

  const renderStandalonePanel = (
    panel: (typeof visiblePanels)[number],
    blockKey: string
  ) => (
    <section
      key={panel.id}
      id={blockKey}
      data-block={blockKey}
      aria-label={panel.title}
      className="w-full glass-panel border rounded-xl overflow-hidden"
    >
      <div className="px-4 py-2.5 border-b glass-header flex items-center justify-between gap-2">
        <h2 className="font-headline text-[13px] font-semibold text-on-surface truncate">
          {panel.title}
        </h2>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => togglePanelMinimized(panel.id)}
            aria-label={panel.minimized ? `Restore ${panel.title}` : `Minimize ${panel.title}`}
            title={panel.minimized ? 'Restore' : 'Minimize'}
            className="w-7 h-7 rounded-md flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-white/[0.07]"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setMaximizedPanelId(panel.id)}
            aria-label={`Maximize ${panel.title}`}
            title="Maximize"
            className="w-7 h-7 rounded-md flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-white/[0.07]"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => togglePanelVisibility(panel.id)}
            aria-label={`Hide ${panel.title}`}
            title="Hide panel"
            className="w-7 h-7 rounded-md flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/40"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {!panel.minimized && <DashboardPanelContent panelId={panel.id} />}
    </section>
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Compact Dashboard Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">
            Company Control Center
          </h1>
          <span className="text-xs text-on-surface-variant">
            Sample data · ₹0 prototype budget
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={quickQuery}
              onFocus={() => setQuickOpen(true)}
              onBlur={() => setTimeout(() => setQuickOpen(false), 140)}
              onChange={(e) => {
                setQuickQuery(e.target.value);
                setQuickOpen(true);
              }}
              placeholder="Quick jump..."
              aria-label="Quick jump to employee, task, or approval"
              className="h-8 w-40 sm:w-48 pl-8 pr-2.5 rounded-lg border glass-inset text-xs text-on-surface placeholder-on-surface-variant focus:border-primary"
            />
            {quickOpen && quickQuery.trim().length > 0 && (
              <div className="absolute right-0 mt-1.5 w-64 max-w-[85vw] rounded-lg border glass-panel shadow-xl z-30 py-1 overflow-hidden">
                {quickResults.length === 0 ? (
                  <div className="px-3 py-2 text-[11px] text-on-surface-variant">
                    No matching employees, tasks, or approvals
                  </div>
                ) : (
                  quickResults.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        item.onSelect();
                        setQuickQuery('');
                        setQuickOpen(false);
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-white/[0.08] flex flex-col gap-0.5 transition-colors"
                    >
                      <span className="text-xs text-on-surface truncate">{item.label}</span>
                      <span className="text-[10px] font-mono text-primary">{item.sub}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div
            role="group"
            aria-label="Dashboard presets"
            className="inline-flex items-center rounded-lg border glass-inset p-0.5"
          >
            {(
              [
                { id: 'full', label: 'Full' },
                { id: 'minimal', label: 'Minimal' },
                { id: 'immersive', label: 'Immersive' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPreset(item.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-all ${
                  preset === item.id
                    ? 'glass-nav-active text-on-surface border'
                    : 'text-on-surface-variant hover:text-on-surface border border-transparent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setManagePanelsOpen(true)}
            className="h-8 px-3 rounded-lg border glass-card-static hover:border-primary/40 text-xs font-medium text-on-surface inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
            Manage Panels
          </button>

          <button
            type="button"
            onClick={resetPanels}
            aria-label="Reset dashboard layout"
            title="Reset Layout"
            className="h-8 px-2.5 rounded-lg border glass-card-static hover:border-primary/40 text-xs text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>
      </div>

      {/* Modular Drag & Reorder Grid */}
      {visiblePanels.length === 0 ? (
        <EmptyState
          title="All dashboard panels are hidden"
          description="Use Manage Panels to show specific panels or reset to the default layout."
          action={
            <button
              type="button"
              onClick={resetPanels}
              className="px-4 py-2 rounded-md bg-primary text-on-primary text-xs font-medium"
            >
              Reset Layout
            </button>
          }
        />
      ) : (
        <>
          {gridPanels.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {gridPanels.map((panel, index) => (
                <section
                  key={panel.id}
                  draggable
                  onDragStart={() => setDraggedId(panel.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggedId && draggedId !== panel.id) setDragOverId(panel.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverId === panel.id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedId && draggedId !== panel.id) {
                      reorderPanels(draggedId, panel.id);
                    }
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedId(null);
                    setDragOverId(null);
                  }}
                  className={`${
                    panel.wide ? 'lg:col-span-12' : 'lg:col-span-6'
                  } glass-panel border rounded-xl overflow-hidden flex flex-col ${
                    dragOverId === panel.id
                      ? 'border-primary ring-1 ring-primary'
                      : ''
                  } ${draggedId === panel.id ? 'opacity-70' : ''}`}
                >
                  {/* Panel Chrome / Drag Handle */}
                  <div className="px-4 py-2.5 border-b glass-header flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="text-on-surface-variant cursor-grab active:cursor-grabbing hidden lg:inline-flex"
                        title="Drag to reorder panel"
                        aria-hidden="true"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </span>
                      <h2 className="font-headline text-[13px] font-semibold text-on-surface truncate">
                        {panel.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => movePanel(panel.id, 'up')}
                        aria-label={`Move ${panel.title} up`}
                        title="Move up"
                        className="w-7 h-7 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === gridPanels.length - 1}
                        onClick={() => movePanel(panel.id, 'down')}
                        aria-label={`Move ${panel.title} down`}
                        title="Move down"
                        className="w-7 h-7 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePanelWidth(panel.id)}
                        aria-label={`Resize ${panel.title} width`}
                        title={panel.wide ? 'Switch to half width' : 'Switch to full width'}
                        className="hidden lg:flex w-7 h-7 rounded items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
                      >
                        {panel.wide ? (
                          <Columns2 className="w-3.5 h-3.5" />
                        ) : (
                          <Square className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePanelMinimized(panel.id)}
                        aria-label={panel.minimized ? `Restore ${panel.title}` : `Minimize ${panel.title}`}
                        title={panel.minimized ? 'Restore' : 'Minimize'}
                        className="w-7 h-7 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMaximizedPanelId(panel.id)}
                        aria-label={`Maximize ${panel.title}`}
                        title="Maximize"
                        className="w-7 h-7 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePanelVisibility(panel.id)}
                        aria-label={`Hide ${panel.title}`}
                        title="Hide panel"
                        className="w-7 h-7 rounded flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/40"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {!panel.minimized && <DashboardPanelContent panelId={panel.id} />}
                </section>
              ))}
            </div>
          )}

          {/* Reports — standalone block (section:nth-of-type(1)) */}
          {reportsPanel && renderStandalonePanel(reportsPanel, 'reports-block')}

          {/* Sub-Agent Control Centre — separate sibling block directly below Reports (section:nth-of-type(2)) */}
          {subAgentsPanel &&
            renderStandalonePanel(subAgentsPanel, 'sub-agent-control-centre-block')}

          {/* Server Room Handle Analytics Preview (deferred until near viewport) */}
          <DeferredViewportBlock fallback={<ViewSkeleton label="Loading analytics preview…" />}>
            <section
              id="handle-analytics-preview"
              aria-label="Server Room Handle Analytics"
              className="w-full glass-panel border rounded-xl overflow-hidden"
            >
              <div className="px-4 py-2.5 border-b glass-header flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h2 className="font-headline text-[13px] font-semibold text-on-surface truncate">
                    Handle Performance Analytics
                  </h2>
                  <span className="text-[11px] text-on-surface-variant hidden sm:inline">
                    5 server room handles · Preview metrics
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('analytics')}
                  className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Open Analytics
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-5 grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5 gap-2">
                  {HANDLE_ANALYTICS_DATA.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setActiveView('analytics')}
                      className="p-2 rounded-lg border glass-card-static hover:border-primary/45 transition-colors flex flex-col items-center gap-1"
                    >
                      <CircularGauge
                        value={h.healthGaugePct}
                        label={h.name}
                        sublabel={formatCompactNumber(h.summaryDelta['30d'].reachTotal)}
                        size={66}
                        strokeWidth={5.5}
                        accentColor={h.id === 'facebook' ? '#d4a96a' : h.id === 'tiktok' ? '#5e8b69' : '#8ec499'}
                      />
                    </button>
                  ))}
                </div>
                <div className="lg:col-span-7">
                  <PerformanceLineChart
                    series={[
                      {
                        id: 'youtube',
                        name: 'YouTube',
                        color: '#8ec499',
                        data: HANDLE_ANALYTICS_DATA[0].series['30d'],
                      },
                      {
                        id: 'instagram',
                        name: 'Instagram',
                        color: '#c7dfcb',
                        data: HANDLE_ANALYTICS_DATA[1].series['30d'],
                      },
                      {
                        id: 'tiktok',
                        name: 'TikTok',
                        color: '#5e8b69',
                        data: HANDLE_ANALYTICS_DATA[2].series['30d'],
                      },
                    ]}
                    metric="reach"
                    height={165}
                    showArea
                    ariaLabel="30-day reach trend across primary server room handles"
                  />
                </div>
              </div>
            </section>
          </DeferredViewportBlock>
        </>
      )}
    </div>
  );
};
