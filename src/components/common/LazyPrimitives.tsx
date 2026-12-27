import React, { useEffect, useRef, useState } from 'react';

interface OfficeSceneSkeletonProps {
  compact?: boolean;
  isFullScreenView?: boolean;
  immersiveMode?: boolean;
}

/**
 * Minimal dark-olive glassmorphic fallback shown while the code-split 3D AI Office chunk loads.
 * Matches the exact dimensions and border treatment of SikeOffice to prevent layout shift.
 */
export const OfficeSceneSkeleton: React.FC<OfficeSceneSkeletonProps> = ({
  compact = false,
  isFullScreenView = false,
  immersiveMode = false,
}) => (
  <div
    role="status"
    aria-label="Loading 3D AI Office"
    className={`relative w-full overflow-hidden rounded-xl border glass-webgl-frame flex flex-col bg-[#0c120d] ${
      immersiveMode
        ? 'h-[calc(100vh-56px)]'
        : isFullScreenView
        ? 'min-h-[560px] lg:h-[calc(100vh-132px)]'
        : compact
        ? 'h-[400px] sm:h-[460px]'
        : 'h-[480px] lg:h-[580px]'
    }`}
  >
    <div className="h-12 px-3 glass-webgl-bar border-b flex items-center justify-between gap-2 shrink-0">
      <div className="h-3 w-44 rounded bg-primary/15" />
      <div className="flex items-center gap-1.5">
        <div className="h-7 w-28 rounded border border-outline-variant/60 bg-surface-container/70" />
        <div className="h-7 w-16 rounded border border-outline-variant/60 bg-surface-container/70" />
      </div>
    </div>
    <div className="flex-1 flex flex-col items-center justify-center gap-2.5 p-6 text-center">
      <div className="w-8 h-8 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
      <span className="text-xs font-medium text-on-surface-variant">
        Loading 3D Indoor Studio…
      </span>
    </div>
  </div>
);

/**
 * Minimal dark-olive glassmorphic fallback for lazy-loaded secondary dashboard views.
 */
export const ViewSkeleton: React.FC<{ label?: string }> = ({ label = 'Loading view…' }) => (
  <div
    role="status"
    aria-label={label}
    className="flex flex-col gap-4"
  >
    <div className="glass-panel border rounded-xl p-5 flex flex-col gap-3">
      <div className="h-5 w-48 rounded bg-primary/15" />
      <div className="h-3 w-72 max-w-full rounded bg-surface-container-highest/70" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="glass-card-static border rounded-xl p-4 h-36 flex flex-col justify-between"
        >
          <div className="h-3.5 w-2/3 rounded bg-surface-container-highest/70" />
          <div className="h-3 w-full rounded bg-surface-container-highest/45" />
          <div className="h-7 w-1/2 rounded bg-primary/10" />
        </div>
      ))}
    </div>
  </div>
);

interface DeferredViewportBlockProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
  rootMargin?: string;
}

/**
 * Defers mounting heavy below-the-fold sections (charts, embedded 3D preview) until near the viewport.
 */
export const DeferredViewportBlock: React.FC<DeferredViewportBlockProps> = ({
  children,
  fallback,
  rootMargin = '280px 0px',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (visible) return;
    const node = hostRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  return (
    <div ref={hostRef} className="w-full">
      {visible ? children : fallback}
    </div>
  );
};

/**
 * Incrementally reveals long card grids as the user scrolls using an invisible IntersectionObserver sentinel.
 * Keeps initial paint fast while ensuring all filtered items render seamlessly on scroll.
 */
export function useProgressiveCount(
  total: number,
  initialCount = 12,
  batchSize = 8
): { visibleCount: number; sentinelRef: React.RefObject<HTMLDivElement | null> } {
  const [visibleCount, setVisibleCount] = useState(() => Math.min(total, initialCount));
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount((prev) => {
      if (total <= initialCount) return total;
      return Math.max(Math.min(total, initialCount), Math.min(total, prev));
    });
  }, [total, initialCount]);

  useEffect(() => {
    if (visibleCount >= total) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisibleCount(total);
      return;
    }
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => Math.min(total, prev + batchSize));
        }
      },
      { rootMargin: '220px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visibleCount, total, batchSize]);

  return { visibleCount, sentinelRef };
}
