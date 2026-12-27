import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Server } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import {
  AnalyticsMetricKey,
  AnalyticsTimeframe,
  formatCompactNumber,
  formatMetricValue,
  HANDLE_ANALYTICS_DATA,
  HandleAnalyticsProfile,
} from '../../data/handleAnalytics';
import { SocialPlatformId } from '../../types/sike';
import { CircularGauge, LineSeriesDef, PerformanceLineChart } from '../analytics/AnalyticsCharts';

const TIMEFRAMES: { id: AnalyticsTimeframe; label: string }[] = [
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
];

const METRICS: { id: AnalyticsMetricKey; label: string }[] = [
  { id: 'reach', label: 'Reach' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'followers', label: 'Followers' },
  { id: 'watchHours', label: 'Watch Hrs' },
];

// Harmonized dark olive & sage-first chart palette with strong contrast on #0c120d
const HANDLE_COLORS: Record<SocialPlatformId, string> = {
  youtube: '#8ec499',   // Luminous sage
  instagram: '#c7dfcb', // Pale botanical mist
  tiktok: '#5e8b69',    // Deep sage
  facebook: '#d4a96a',  // Warm ochre accent
  x: '#82a089',         // Muted eucalyptus
};

export const AnalyticsView: React.FC = () => {
  const { setActiveView, setSelectedServerId, selectEmployee, socialServers } = useSike();

  const [timeframe, setTimeframe] = useState<AnalyticsTimeframe>('30d');
  const [metric, setMetric] = useState<AnalyticsMetricKey>('reach');
  const [selectedHandleId, setSelectedHandleId] = useState<SocialPlatformId>('youtube');
  const [hiddenHandles, setHiddenHandles] = useState<Record<string, boolean>>({});

  const toggleHandleVisibility = (id: SocialPlatformId) => {
    setHiddenHandles((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      const stillVisible = HANDLE_ANALYTICS_DATA.some((h) => !next[h.id]);
      if (!stillVisible) return prev; // Keep at least one line visible
      return next;
    });
  };

  const totals = useMemo(() => {
    let reach = 0;
    let followers = 0;
    let watch = 0;
    let engSum = 0;
    let healthSum = 0;
    let retentionSum = 0;
    let consistencySum = 0;
    let reachDeltaSum = 0;
    let engDeltaSum = 0;
    let folDeltaSum = 0;
    let watchDeltaSum = 0;

    HANDLE_ANALYTICS_DATA.forEach((h) => {
      const d = h.summaryDelta[timeframe];
      reach += d.reachTotal;
      followers += d.netFollowers;
      watch += d.watchTotal;
      engSum += d.avgEngagement;
      healthSum += h.healthGaugePct;
      retentionSum += h.retentionGaugePct;
      consistencySum += h.consistencyGaugePct;
      reachDeltaSum += d.reachDeltaPct;
      engDeltaSum += d.engagementDeltaPct;
      folDeltaSum += d.followerDeltaPct;
      watchDeltaSum += d.watchDeltaPct;
    });

    const n = HANDLE_ANALYTICS_DATA.length || 1;
    return {
      reach,
      followers,
      watch,
      avgEngagement: engSum / n,
      avgHealth: Math.round(healthSum / n),
      avgRetention: Math.round(retentionSum / n),
      avgConsistency: Math.round(consistencySum / n),
      reachDelta: reachDeltaSum / n,
      engDelta: engDeltaSum / n,
      folDelta: folDeltaSum / n,
      watchDelta: watchDeltaSum / n,
    };
  }, [timeframe]);

  const overviewSeries: LineSeriesDef[] = useMemo(
    () =>
      HANDLE_ANALYTICS_DATA.filter((h) => !hiddenHandles[h.id]).map((h) => ({
        id: h.id,
        name: h.name,
        color: HANDLE_COLORS[h.id],
        data: h.series[timeframe],
      })),
    [timeframe, hiddenHandles]
  );

  const selectedProfile: HandleAnalyticsProfile =
    HANDLE_ANALYTICS_DATA.find((h) => h.id === selectedHandleId) ?? HANDLE_ANALYTICS_DATA[0];

  const handleFocusRackIn3D = (id: SocialPlatformId) => {
    setSelectedServerId(id);
    setActiveView('office');
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Interactive Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-headline text-[24px] font-semibold text-on-surface tracking-tight">
            Analytics
          </h1>
          <p className="text-xs text-on-surface-variant mt-1">
            Per-handle reporting across {HANDLE_ANALYTICS_DATA.length} server room handles
            <span aria-hidden="true"> · </span>
            Sample preview data (no live APIs connected)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Analytics metric"
            className="inline-flex items-center rounded-lg border glass-inset p-0.5"
          >
            {METRICS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors border ${
                  metric === m.id
                    ? 'glass-nav-active text-primary'
                    : 'text-on-surface-variant hover:text-on-surface border-transparent'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Analytics timeframe"
            className="inline-flex items-center rounded-lg border glass-inset p-0.5"
          >
            {TIMEFRAMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeframe(t.id)}
                className={`px-2.5 py-1.5 rounded-md font-mono text-xs font-medium whitespace-nowrap transition-colors border ${
                  timeframe === t.id
                    ? 'bg-primary text-on-primary border-primary'
                    : 'text-on-surface-variant hover:text-on-surface border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Aggregate KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
        <div className="glass-panel border rounded-xl p-4 flex flex-col justify-between gap-1.5">
          <span className="text-xs text-on-surface-variant">Combined Reach</span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-2xl font-semibold text-on-surface tabular-nums">
              {formatCompactNumber(totals.reach)}
            </span>
            <span className="font-mono text-xs text-primary tabular-nums">
              +{totals.reachDelta.toFixed(1)}%
            </span>
          </div>
          <span className="text-[11px] text-on-surface-variant font-mono">
            5 handles · {timeframe.toUpperCase()} window
          </span>
        </div>

        <div className="glass-panel border rounded-xl p-4 flex flex-col justify-between gap-1.5">
          <span className="text-xs text-on-surface-variant">Avg Engagement Rate</span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-2xl font-semibold text-primary tabular-nums">
              {totals.avgEngagement.toFixed(2)}%
            </span>
            <span className="font-mono text-xs text-primary tabular-nums">
              +{totals.engDelta.toFixed(1)} pt
            </span>
          </div>
          <span className="text-[11px] text-on-surface-variant font-mono">
            Cross-platform mean
          </span>
        </div>

        <div className="glass-panel border rounded-xl p-4 flex flex-col justify-between gap-1.5">
          <span className="text-xs text-on-surface-variant">Net Follower Growth</span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-2xl font-semibold text-on-surface tabular-nums">
              +{formatCompactNumber(totals.followers)}
            </span>
            <span className="font-mono text-xs text-primary tabular-nums">
              +{totals.folDelta.toFixed(1)}%
            </span>
          </div>
          <span className="text-[11px] text-on-surface-variant font-mono">
            Projected demo delta
          </span>
        </div>

        <div className="glass-panel border rounded-xl p-4 flex flex-col justify-between gap-1.5">
          <span className="text-xs text-on-surface-variant">Total Watch Time</span>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-2xl font-semibold text-on-surface tabular-nums">
              {formatCompactNumber(totals.watch)} h
            </span>
            <span className="font-mono text-xs text-primary tabular-nums">
              +{totals.watchDelta.toFixed(1)}%
            </span>
          </div>
          <span className="text-[11px] text-on-surface-variant font-mono">
            Combined viewing hours
          </span>
        </div>
      </div>

      {/* Multi-Handle Performance Line Graph & Aggregate Circular Gauges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section
          aria-label="Multi-handle performance comparison"
          className="lg:col-span-8 glass-panel border rounded-xl p-5 flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-[15px] font-semibold text-on-surface">
                Server Room Handle Comparison
              </h2>
              <p className="text-xs text-on-surface-variant">
                {METRICS.find((m) => m.id === metric)?.label} trend over {timeframe.toUpperCase()} — toggle handles below to compare
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {HANDLE_ANALYTICS_DATA.map((h) => {
                const isOff = !!hiddenHandles[h.id];
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHandleVisibility(h.id)}
                    aria-pressed={!isOff}
                    className={`px-2 py-1 rounded-md border text-[11px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      isOff
                        ? 'border-outline-variant/60 text-on-surface-variant/60 bg-transparent'
                        : 'border-primary/30 text-on-surface glass-card-static'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: HANDLE_COLORS[h.id],
                        opacity: isOff ? 0.3 : 1,
                      }}
                    />
                    {h.name}
                  </button>
                );
              })}
            </div>
          </div>

          <PerformanceLineChart
            series={overviewSeries}
            metric={metric}
            height={250}
            showArea={overviewSeries.length <= 2}
            ariaLabel={`Multi-handle ${metric} performance line chart over ${timeframe}`}
          />
        </section>

        <section
          aria-label="Aggregate channel health gauges"
          className="lg:col-span-4 glass-panel border rounded-xl p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <h2 className="font-headline text-[15px] font-semibold text-on-surface">
              Portfolio Gauges
            </h2>
            <p className="text-xs text-on-surface-variant">
              Mean readiness scores across all 5 racks
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 py-2">
            <CircularGauge
              value={totals.avgHealth}
              label="Readiness"
              sublabel="Avg score"
              size={88}
              strokeWidth={7}
              accentColor="#8ec499"
            />
            <CircularGauge
              value={totals.avgRetention}
              label="Retention"
              sublabel="Completion"
              size={88}
              strokeWidth={7}
              accentColor="#5e8b69"
            />
            <CircularGauge
              value={totals.avgConsistency}
              label="Cadence"
              sublabel="Schedule"
              size={88}
              strokeWidth={7}
              accentColor="#c7dfcb"
            />
          </div>

          <div className="pt-3 border-t border-white/[0.08] flex flex-col gap-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Server room handles</span>
              <span className="font-mono text-on-surface tabular-nums">
                {socialServers.length} configured
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-on-surface-variant">API connection state</span>
              <span className="font-mono text-secondary">Not connected</span>
            </div>
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Prototype spend</span>
              <span className="font-mono text-primary tabular-nums">₹0.00</span>
            </div>
          </div>
        </section>
      </div>

      {/* Per-Handle Reporting Grid (All 5 Server Room Handles) */}
      <section aria-label="Per-handle performance reports" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-headline text-base font-semibold text-on-surface">
            Per-Handle Reports
          </h2>
          <span className="text-xs text-on-surface-variant">
            Select any handle to inspect its recent content table below
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
          {HANDLE_ANALYTICS_DATA.map((profile) => {
            const isSelected = profile.id === selectedHandleId;
            const summary = profile.summaryDelta[timeframe];
            const color = HANDLE_COLORS[profile.id];
            const station = socialServers.find((s) => s.id === profile.id);

            return (
              <article
                key={profile.id}
                onClick={() => setSelectedHandleId(profile.id)}
                className={`glass-panel border rounded-xl p-5 flex flex-col gap-4 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-primary/60 glass-accent-sage'
                    : 'hover:border-primary/35'
                }`}
              >
                {/* Handle Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-on-surface-variant">
                      <span style={{ color }}>{profile.rackLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{profile.handle}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-secondary">
                        {station?.connectionStatus ?? 'Not connected'}
                      </span>
                    </div>
                    <h3 className="font-headline text-[17px] font-semibold text-on-surface mt-0.5">
                      {profile.name}
                    </h3>
                    <p className="text-[11px] text-on-surface-variant mt-0.5">
                      {profile.cadence}
                      <span aria-hidden="true"> · </span>
                      Owner{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          selectEmployee(profile.ownerCode);
                        }}
                        className="font-mono text-primary hover:underline"
                      >
                        {profile.ownerCode}
                      </button>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFocusRackIn3D(profile.id);
                    }}
                    className="h-8 px-2.5 rounded-lg border border-primary/30 glass-card-static hover:border-primary text-[11px] font-medium text-on-surface inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Server className="w-3.5 h-3.5 text-primary" />
                    <span>View in 3D</span>
                  </button>
                </div>

                {/* 4 Circular Progress Gauges for Handle Metrics */}
                <div className="grid grid-cols-4 gap-2 py-2 border-y border-white/[0.08]">
                  <CircularGauge
                    value={profile.healthGaugePct}
                    label="Health"
                    size={72}
                    strokeWidth={6}
                    accentColor={color}
                  />
                  <CircularGauge
                    value={profile.engagementGaugePct}
                    label="Engage"
                    size={72}
                    strokeWidth={6}
                    accentColor="#8ec499"
                  />
                  <CircularGauge
                    value={profile.retentionGaugePct}
                    label="Retention"
                    size={72}
                    strokeWidth={6}
                    accentColor="#5e8b69"
                  />
                  <CircularGauge
                    value={profile.consistencyGaugePct}
                    label="Cadence"
                    size={72}
                    strokeWidth={6}
                    accentColor="#c7dfcb"
                  />
                </div>

                {/* Dedicated Per-Handle Line Graph */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-on-surface-variant">
                      {METRICS.find((m) => m.id === metric)?.label} trend ({timeframe.toUpperCase()})
                    </span>
                    <span className="font-mono text-primary tabular-nums">
                      {metric === 'reach' && formatCompactNumber(summary.reachTotal)}
                      {metric === 'engagement' && `${summary.avgEngagement.toFixed(2)}%`}
                      {metric === 'followers' && `+${formatCompactNumber(summary.netFollowers)}`}
                      {metric === 'watchHours' && `${formatCompactNumber(summary.watchTotal)} h`}
                    </span>
                  </div>
                  <PerformanceLineChart
                    series={[
                      {
                        id: profile.id,
                        name: profile.name,
                        color,
                        data: profile.series[timeframe],
                      },
                    ]}
                    metric={metric}
                    height={165}
                    showArea
                    ariaLabel={`${profile.name} ${metric} line graph over ${timeframe}`}
                  />
                </div>

                {/* Numeric Summary Strip */}
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/[0.08] text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-on-surface-variant block">Reach</span>
                    <span className="font-mono text-on-surface tabular-nums">
                      {formatCompactNumber(summary.reachTotal)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-on-surface-variant block">Engagement</span>
                    <span className="font-mono text-primary tabular-nums">
                      {summary.avgEngagement.toFixed(2)}%
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-on-surface-variant block">Followers</span>
                    <span className="font-mono text-on-surface tabular-nums">
                      +{formatCompactNumber(summary.netFollowers)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] text-on-surface-variant block">Watch Hrs</span>
                    <span className="font-mono text-on-surface tabular-nums">
                      {formatCompactNumber(summary.watchTotal)} h
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Selected Handle Detailed Content Breakdown Table */}
      <section
        aria-label={`${selectedProfile.name} recent content breakdown`}
        className="glass-panel border rounded-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b glass-header flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[15px] font-semibold text-on-surface">
              {selectedProfile.name} Content Breakdown
            </h2>
            <p className="text-xs text-on-surface-variant">
              {selectedProfile.handle}
              <span aria-hidden="true"> · </span>
              {selectedProfile.rackLabel}
              <span aria-hidden="true"> · </span>
              Latest {selectedProfile.recentContent.length} sample entries
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleFocusRackIn3D(selectedProfile.id)}
            className="text-xs text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            Inspect {selectedProfile.rackLabel} in Office
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-on-surface-variant">
                <th className="px-5 py-2.5 font-medium">Title</th>
                <th className="px-4 py-2.5 font-medium">Format</th>
                <th className="px-4 py-2.5 font-medium">Published</th>
                <th className="px-4 py-2.5 font-medium text-right">Reach</th>
                <th className="px-4 py-2.5 font-medium text-right">Engagement</th>
                <th className="px-5 py-2.5 font-medium text-right">Completion</th>
              </tr>
            </thead>
            <tbody>
              {selectedProfile.recentContent.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-white/[0.06] last:border-b-0 hover:bg-primary/[0.06] transition-colors h-11"
                >
                  <td className="px-5 py-2 text-on-surface font-medium whitespace-nowrap">
                    {row.title}
                  </td>
                  <td className="px-4 py-2 text-on-surface-variant whitespace-nowrap">
                    {row.format}
                  </td>
                  <td className="px-4 py-2 text-on-surface-variant whitespace-nowrap font-mono">
                    {row.published}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-on-surface tabular-nums">
                    {formatCompactNumber(row.reach)}
                  </td>
                  <td className="px-4 py-2 text-right font-mono text-primary tabular-nums">
                    {row.engagementRate.toFixed(1)}%
                  </td>
                  <td className="px-5 py-2 text-right font-mono text-on-surface tabular-nums">
                    {row.completionPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Metric Reference Note */}
      <div className="text-[11px] text-on-surface-variant flex flex-wrap items-center justify-between gap-2 px-1">
        <span>
          Displayed handle metrics use illustrative demo data for all 5 approved server room racks (YouTube, Instagram, TikTok, Facebook, X).
        </span>
        <span className="font-mono tabular-nums">
          Current view: {formatMetricValue(metric, totals[metric === 'watchHours' ? 'watch' : metric === 'followers' ? 'followers' : metric === 'engagement' ? 'avgEngagement' : 'reach'])}
        </span>
      </div>
    </div>
  );
};
