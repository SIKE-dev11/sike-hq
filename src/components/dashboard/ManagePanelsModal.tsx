import React from 'react';
import { ArrowDown, ArrowUp, RotateCcw } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { ModalShell } from '../common/UI';

export const ManagePanelsModal: React.FC = () => {
  const {
    managePanelsOpen,
    setManagePanelsOpen,
    panels,
    preset,
    applyPreset,
    togglePanelVisibility,
    togglePanelWidth,
    movePanel,
    resetPanels,
  } = useSike();

  const sorted = [...panels].sort((a, b) => a.order - b.order);

  return (
    <ModalShell
      open={managePanelsOpen}
      onClose={() => setManagePanelsOpen(false)}
      title="Manage Panels"
      subtitle="Show, hide, reorder, resize width, or apply a layout preset (saved locally in browser)."
      maxWidth="max-w-xl"
    >
      <div className="flex flex-col gap-5">
        {/* Presets */}
        <div>
          <p className="text-xs font-semibold text-on-surface mb-2">Layout Presets</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'full', label: 'Full Dashboard' },
                { id: 'minimal', label: 'Minimal' },
                { id: 'immersive', label: 'Immersive Office' },
                { id: 'custom', label: 'Custom Layout' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'custom') return;
                  applyPreset(item.id);
                  if (item.id === 'immersive') setManagePanelsOpen(false);
                }}
                className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors ${
                  preset === item.id
                    ? 'border-primary bg-primary-container/40 text-on-primary-container'
                    : 'border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Panel Checklist + Ordering */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-on-surface">
              Panels ({sorted.filter((p) => p.visible).length} visible)
            </p>
            <button
              type="button"
              onClick={resetPanels}
              className="text-xs text-primary hover:underline inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset Layout
            </button>
          </div>
          <div className="divide-y divide-outline-variant border border-outline-variant rounded-md bg-surface-container-low max-h-[340px] overflow-y-auto">
            {sorted.map((panel, index) => (
              <div
                key={panel.id}
                className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <label className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={panel.visible}
                    onChange={() => togglePanelVisibility(panel.id)}
                    className="rounded border-outline-variant bg-surface-container text-primary"
                  />
                  <span className="text-on-surface truncate">{panel.title}</span>
                </label>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => togglePanelWidth(panel.id)}
                    className="px-2 py-1 rounded border border-outline-variant bg-surface-container text-[11px] text-on-surface-variant hover:text-on-surface"
                  >
                    {panel.wide ? 'Wide' : 'Half'}
                  </button>
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => movePanel(panel.id, 'up')}
                    aria-label={`Move ${panel.title} up`}
                    className="w-7 h-7 rounded border border-outline-variant bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === sorted.length - 1}
                    onClick={() => movePanel(panel.id, 'down')}
                    aria-label={`Move ${panel.title} down`}
                    className="w-7 h-7 rounded border border-outline-variant bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant">
          <button
            type="button"
            onClick={() => setManagePanelsOpen(false)}
            className="px-4 py-2 rounded-md bg-primary text-on-primary text-xs font-medium hover:bg-primary/90"
          >
            Done
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
