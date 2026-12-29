import React, { useEffect, useRef, useState } from 'react';
import { Monitor } from 'lucide-react';
import { HardwareTier } from './scene/useAdaptiveLoader';

interface ResolutionScaleControlProps {
  scale: number;
  baseDpr: number;
  hardwareTier: HardwareTier;
  recommendedScale: number;
  disabled?: boolean;
  onChange: (nextScale: number) => void;
}

const PRESETS = [
  { id: 'ultra', label: 'Ultra', value: 1.0, hint: 'Full crispness' },
  { id: 'balanced', label: 'Balanced', value: 0.75, hint: 'Recommended mix' },
  { id: 'performance', label: 'Performance', value: 0.5, hint: 'Max FPS' },
] as const;

/**
 * Compact manual WebGL resolution-scaling control styled to match Panels & Immersive.
 * Adjusts ONLY the WebGL canvas drawing buffer in real time (zero reload / zero camera reset);
 * all HTML/DOM overlays remain at sharp native resolution.
 */
export const ResolutionScaleControl: React.FC<ResolutionScaleControlProps> = ({
  scale,
  baseDpr,
  hardwareTier,
  recommendedScale,
  disabled = false,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const effectiveDpr = (baseDpr * scale).toFixed(2);
  const scaleLabel = `${scale.toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')}x`;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-label={`Render resolution scale (${scaleLabel})`}
        title="Adjust 3D render resolution live (UI stays crisp native resolution)"
        onClick={() => setOpen((v) => !v)}
        className={`h-8 px-2.5 rounded border inline-flex items-center gap-1.5 text-xs font-mono whitespace-nowrap transition-colors disabled:opacity-40 disabled:pointer-events-none ${
          open
            ? 'border-primary bg-primary text-on-primary font-medium'
            : 'border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
        }`}
      >
        <Monitor className="w-3.5 h-3.5 shrink-0" />
        <span>{scaleLabel}</span>
      </button>

      {open && !disabled && (
        <div
          role="dialog"
          aria-label="3D Render Resolution Settings"
          className="absolute right-0 mt-1.5 z-30 w-60 rounded-lg border border-outline-variant bg-[#0f1711]/95 shadow-xl p-3 text-xs text-on-surface flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-on-surface">Render Scale</span>
            <span className="font-mono text-[10px] text-primary">
              {scaleLabel} ({effectiveDpr} DPR)
            </span>
          </div>

          {/* Preset Buttons */}
          <div className="grid grid-cols-1 gap-1">
            {PRESETS.map((preset) => {
              const active = Math.abs(scale - preset.value) < 0.001;
              const isRec = Math.abs(recommendedScale - preset.value) < 0.001;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange(preset.value)}
                  className={`w-full px-2.5 py-1.5 rounded border text-left flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'border-primary bg-primary/15 text-on-surface font-medium'
                      : 'border-outline-variant/60 bg-surface-container/60 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>{preset.label}</span>
                    {isRec && (
                      <span className="text-[9px] font-mono text-primary/90 border border-primary/40 rounded px-1">
                        AUTO
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[11px]">{preset.value.toFixed(2).replace(/\.00$/, '.0')}x</span>
                </button>
              );
            })}
          </div>

          {/* Custom Fine-Grained Slider (0.5x – 1.0x in 0.05 steps) */}
          <label className="flex flex-col gap-1 pt-1 border-t border-outline-variant/50">
            <div className="flex items-center justify-between text-[10px] text-on-surface-variant">
              <span>Custom Scale (0.5x–1.0x)</span>
              <span className="font-mono text-on-surface">{scaleLabel}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={1.0}
              step={0.05}
              value={scale}
              onChange={(e) => onChange(Number(e.target.value))}
              aria-label="Custom 3D render resolution scale"
              className="w-full accent-[#8ec499]"
            />
          </label>

          <div className="text-[10px] text-on-surface-variant leading-snug pt-0.5">
            Device tier: <span className="text-on-surface font-mono uppercase">{hardwareTier}</span>.
            Scales only the 3D canvas buffer; labels & toolbar remain native resolution.
          </div>
        </div>
      )}
    </div>
  );
};
