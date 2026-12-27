import { SocialPlatformId } from '../types/sike';

export type AnalyticsTimeframe = '7d' | '30d' | '90d';
export type AnalyticsMetricKey = 'reach' | 'engagement' | 'followers' | 'watchHours';

export interface HandleSeriesPoint {
  label: string;
  reach: number;
  engagement: number; // percentage e.g. 5.4
  followers: number;
  watchHours: number;
}

export interface HandleContentRow {
  id: string;
  title: string;
  format: string;
  published: string;
  reach: number;
  engagementRate: number;
  completionPct: number;
}

export interface HandleAnalyticsProfile {
  id: SocialPlatformId;
  rackLabel: string;
  name: string;
  handle: string;
  ownerCode: string;
  cadence: string;
  healthGaugePct: number;       // Overall channel readiness / health score
  engagementGaugePct: number;   // Engagement velocity vs target
  retentionGaugePct: number;    // Audience retention / completion
  consistencyGaugePct: number;  // Schedule adherence
  series: Record<AnalyticsTimeframe, HandleSeriesPoint[]>;
  summaryDelta: Record<
    AnalyticsTimeframe,
    {
      reachTotal: number;
      reachDeltaPct: number;
      avgEngagement: number;
      engagementDeltaPct: number;
      netFollowers: number;
      followerDeltaPct: number;
      watchTotal: number;
      watchDeltaPct: number;
    }
  >;
  recentContent: HandleContentRow[];
}

export const HANDLE_ANALYTICS_DATA: HandleAnalyticsProfile[] = [
  {
    id: 'youtube',
    rackLabel: 'SRV-YT',
    name: 'YouTube',
    handle: '@sike-studio-yt',
    ownerCode: 'E12',
    cadence: '3 long-form · 5 shorts / wk',
    healthGaugePct: 86,
    engagementGaugePct: 74,
    retentionGaugePct: 68,
    consistencyGaugePct: 92,
    series: {
      '7d': [
        { label: 'Mon', reach: 18400, engagement: 5.1, followers: 140, watchHours: 1120 },
        { label: 'Tue', reach: 22100, engagement: 5.4, followers: 165, watchHours: 1340 },
        { label: 'Wed', reach: 20600, engagement: 5.2, followers: 152, watchHours: 1280 },
        { label: 'Thu', reach: 27800, engagement: 6.1, followers: 228, watchHours: 1690 },
        { label: 'Fri', reach: 31200, engagement: 6.4, followers: 274, watchHours: 1920 },
        { label: 'Sat', reach: 29400, engagement: 6.0, followers: 241, watchHours: 1810 },
        { label: 'Sun', reach: 34600, engagement: 6.7, followers: 312, watchHours: 2140 },
      ],
      '30d': [
        { label: 'Wk 1', reach: 118000, engagement: 4.9, followers: 890, watchHours: 7100 },
        { label: 'Wk 2', reach: 132400, engagement: 5.3, followers: 1040, watchHours: 8050 },
        { label: 'Wk 3', reach: 154800, engagement: 5.8, followers: 1290, watchHours: 9420 },
        { label: 'Wk 4', reach: 184100, engagement: 6.2, followers: 1512, watchHours: 11300 },
      ],
      '90d': [
        { label: 'M1', reach: 420000, engagement: 4.6, followers: 3200, watchHours: 26400 },
        { label: 'M2', reach: 512000, engagement: 5.2, followers: 4080, watchHours: 31900 },
        { label: 'M3', reach: 589300, engagement: 5.8, followers: 4732, watchHours: 35870 },
      ],
    },
    summaryDelta: {
      '7d': { reachTotal: 184100, reachDeltaPct: 14.2, avgEngagement: 5.84, engagementDeltaPct: 0.6, netFollowers: 1512, followerDeltaPct: 18.4, watchTotal: 11300, watchDeltaPct: 11.7 },
      '30d': { reachTotal: 589300, reachDeltaPct: 21.6, avgEngagement: 5.55, engagementDeltaPct: 0.8, netFollowers: 4732, followerDeltaPct: 24.1, watchTotal: 35870, watchDeltaPct: 19.3 },
      '90d': { reachTotal: 1521300, reachDeltaPct: 34.8, avgEngagement: 5.2, engagementDeltaPct: 1.1, netFollowers: 12012, followerDeltaPct: 31.2, watchTotal: 94170, watchDeltaPct: 27.6 },
    },
    recentContent: [
      { id: 'yt-1', title: 'Autonomous Editing Workflows Explained', format: 'Long-form · 14m', published: '2 days ago', reach: 46200, engagementRate: 6.8, completionPct: 64 },
      { id: 'yt-2', title: 'Studio Architecture Breakdown (Demo)', format: 'Long-form · 11m', published: '5 days ago', reach: 38900, engagementRate: 5.9, completionPct: 61 },
      { id: 'yt-3', title: '60-Second Prompt QA Checklist', format: 'Short · 54s', published: '6 days ago', reach: 29400, engagementRate: 7.4, completionPct: 82 },
    ],
  },
  {
    id: 'instagram',
    rackLabel: 'SRV-IG',
    name: 'Instagram',
    handle: '@sike.studio',
    ownerCode: 'E13',
    cadence: '1 reel · 2 carousels / day',
    healthGaugePct: 79,
    engagementGaugePct: 84,
    retentionGaugePct: 72,
    consistencyGaugePct: 81,
    series: {
      '7d': [
        { label: 'Mon', reach: 14200, engagement: 6.9, followers: 188, watchHours: 390 },
        { label: 'Tue', reach: 15800, engagement: 7.2, followers: 214, watchHours: 430 },
        { label: 'Wed', reach: 17900, engagement: 7.5, followers: 256, watchHours: 485 },
        { label: 'Thu', reach: 16400, engagement: 7.1, followers: 203, watchHours: 440 },
        { label: 'Fri', reach: 21300, engagement: 8.1, followers: 318, watchHours: 575 },
        { label: 'Sat', reach: 24900, engagement: 8.6, followers: 384, watchHours: 660 },
        { label: 'Sun', reach: 22600, engagement: 8.2, followers: 342, watchHours: 610 },
      ],
      '30d': [
        { label: 'Wk 1', reach: 88200, engagement: 6.4, followers: 1120, watchHours: 2380 },
        { label: 'Wk 2', reach: 96400, engagement: 6.9, followers: 1295, watchHours: 2640 },
        { label: 'Wk 3', reach: 118500, engagement: 7.4, followers: 1610, watchHours: 3190 },
        { label: 'Wk 4', reach: 133100, engagement: 7.9, followers: 1905, watchHours: 3590 },
      ],
      '90d': [
        { label: 'M1', reach: 312000, engagement: 6.1, followers: 3840, watchHours: 8400 },
        { label: 'M2', reach: 388000, engagement: 6.8, followers: 4920, watchHours: 10520 },
        { label: 'M3', reach: 436200, engagement: 7.5, followers: 5930, watchHours: 11800 },
      ],
    },
    summaryDelta: {
      '7d': { reachTotal: 133100, reachDeltaPct: 11.8, avgEngagement: 7.66, engagementDeltaPct: 0.9, netFollowers: 1905, followerDeltaPct: 15.6, watchTotal: 3590, watchDeltaPct: 10.4 },
      '30d': { reachTotal: 436200, reachDeltaPct: 18.4, avgEngagement: 7.15, engagementDeltaPct: 1.2, netFollowers: 5930, followerDeltaPct: 22.8, watchTotal: 11800, watchDeltaPct: 17.1 },
      '90d': { reachTotal: 1136200, reachDeltaPct: 29.3, avgEngagement: 6.8, engagementDeltaPct: 1.4, netFollowers: 14690, followerDeltaPct: 28.4, watchTotal: 30720, watchDeltaPct: 25.2 },
    },
    recentContent: [
      { id: 'ig-1', title: 'Minimal Olive Palette UI Teardown', format: 'Carousel · 8 slides', published: '1 day ago', reach: 31400, engagementRate: 8.9, completionPct: 76 },
      { id: 'ig-2', title: 'Day in the Virtual Studio', format: 'Reel · 38s', published: '3 days ago', reach: 28700, engagementRate: 8.3, completionPct: 71 },
      { id: 'ig-3', title: 'Hook Framing Guide v2', format: 'Reel · 42s', published: '6 days ago', reach: 21500, engagementRate: 7.2, completionPct: 68 },
    ],
  },
  {
    id: 'tiktok',
    rackLabel: 'SRV-TT',
    name: 'TikTok',
    handle: '@sikecreates',
    ownerCode: 'E14',
    cadence: '2 short clips / day',
    healthGaugePct: 72,
    engagementGaugePct: 88,
    retentionGaugePct: 62,
    consistencyGaugePct: 69,
    series: {
      '7d': [
        { label: 'Mon', reach: 26500, engagement: 8.1, followers: 290, watchHours: 520 },
        { label: 'Tue', reach: 31400, engagement: 8.6, followers: 365, watchHours: 615 },
        { label: 'Wed', reach: 24800, engagement: 7.8, followers: 248, watchHours: 480 },
        { label: 'Thu', reach: 38900, engagement: 9.2, followers: 492, watchHours: 765 },
        { label: 'Fri', reach: 42100, engagement: 9.5, followers: 540, watchHours: 830 },
        { label: 'Sat', reach: 46800, engagement: 10.1, followers: 618, watchHours: 920 },
        { label: 'Sun', reach: 39200, engagement: 9.0, followers: 482, watchHours: 770 },
      ],
      '30d': [
        { label: 'Wk 1', reach: 162000, engagement: 7.9, followers: 1840, watchHours: 3120 },
        { label: 'Wk 2', reach: 189000, engagement: 8.4, followers: 2210, watchHours: 3680 },
        { label: 'Wk 3', reach: 214500, engagement: 8.7, followers: 2640, watchHours: 4190 },
        { label: 'Wk 4', reach: 249700, engagement: 9.0, followers: 3035, watchHours: 4900 },
      ],
      '90d': [
        { label: 'M1', reach: 540000, engagement: 7.6, followers: 6120, watchHours: 10400 },
        { label: 'M2', reach: 690000, engagement: 8.2, followers: 8040, watchHours: 13450 },
        { label: 'M3', reach: 815200, engagement: 8.8, followers: 9725, watchHours: 15890 },
      ],
    },
    summaryDelta: {
      '7d': { reachTotal: 249700, reachDeltaPct: 16.4, avgEngagement: 8.9, engagementDeltaPct: 1.3, netFollowers: 3035, followerDeltaPct: 21.0, watchTotal: 4900, watchDeltaPct: 14.8 },
      '30d': { reachTotal: 815200, reachDeltaPct: 26.2, avgEngagement: 8.5, engagementDeltaPct: 1.5, netFollowers: 9725, followerDeltaPct: 29.4, watchTotal: 15890, watchDeltaPct: 23.1 },
      '90d': { reachTotal: 2045200, reachDeltaPct: 39.5, avgEngagement: 8.2, engagementDeltaPct: 1.8, netFollowers: 23885, followerDeltaPct: 36.7, watchTotal: 39740, watchDeltaPct: 31.9 },
    },
    recentContent: [
      { id: 'tt-1', title: '3-Second Visual Hook Swap', format: 'Clip · 29s', published: '18 hrs ago', reach: 62400, engagementRate: 10.4, completionPct: 69 },
      { id: 'tt-2', title: '20-Agent Office Tour', format: 'Clip · 45s', published: '3 days ago', reach: 49800, engagementRate: 9.2, completionPct: 61 },
      { id: 'tt-3', title: 'Before & After Color Grade', format: 'Clip · 22s', published: '5 days ago', reach: 38100, engagementRate: 8.6, completionPct: 74 },
    ],
  },
  {
    id: 'facebook',
    rackLabel: 'SRV-FB',
    name: 'Facebook',
    handle: 'fb.com/sikestudio',
    ownerCode: 'E15',
    cadence: '4 posts · 2 reels / wk',
    healthGaugePct: 64,
    engagementGaugePct: 58,
    retentionGaugePct: 55,
    consistencyGaugePct: 78,
    series: {
      '7d': [
        { label: 'Mon', reach: 8200, engagement: 3.4, followers: 62, watchHours: 240 },
        { label: 'Tue', reach: 9100, engagement: 3.7, followers: 74, watchHours: 270 },
        { label: 'Wed', reach: 8600, engagement: 3.5, followers: 68, watchHours: 255 },
        { label: 'Thu', reach: 10400, engagement: 4.0, followers: 89, watchHours: 310 },
        { label: 'Fri', reach: 11200, engagement: 4.2, followers: 97, watchHours: 335 },
        { label: 'Sat', reach: 10100, engagement: 3.9, followers: 83, watchHours: 300 },
        { label: 'Sun', reach: 9600, engagement: 3.8, followers: 79, watchHours: 285 },
      ],
      '30d': [
        { label: 'Wk 1', reach: 56400, engagement: 3.2, followers: 410, watchHours: 1620 },
        { label: 'Wk 2', reach: 59800, engagement: 3.4, followers: 452, watchHours: 1740 },
        { label: 'Wk 3', reach: 64200, engagement: 3.6, followers: 518, watchHours: 1880 },
        { label: 'Wk 4', reach: 67200, engagement: 3.8, followers: 552, watchHours: 1995 },
      ],
      '90d': [
        { label: 'M1', reach: 205000, engagement: 3.0, followers: 1480, watchHours: 5940 },
        { label: 'M2', reach: 229000, engagement: 3.3, followers: 1690, watchHours: 6680 },
        { label: 'M3', reach: 247600, engagement: 3.5, followers: 1932, watchHours: 7235 },
      ],
    },
    summaryDelta: {
      '7d': { reachTotal: 67200, reachDeltaPct: 4.7, avgEngagement: 3.79, engagementDeltaPct: 0.2, netFollowers: 552, followerDeltaPct: 6.5, watchTotal: 1995, watchDeltaPct: 5.1 },
      '30d': { reachTotal: 247600, reachDeltaPct: 8.1, avgEngagement: 3.5, engagementDeltaPct: 0.4, netFollowers: 1932, followerDeltaPct: 10.2, watchTotal: 7235, watchDeltaPct: 8.8 },
      '90d': { reachTotal: 681600, reachDeltaPct: 12.6, avgEngagement: 3.27, engagementDeltaPct: 0.5, netFollowers: 5102, followerDeltaPct: 13.4, watchTotal: 19855, watchDeltaPct: 11.9 },
    },
    recentContent: [
      { id: 'fb-1', title: 'Weekly Creator Ops Digest', format: 'Link post · Guide', published: '2 days ago', reach: 14800, engagementRate: 4.4, completionPct: 58 },
      { id: 'fb-2', title: 'Community Q&A Recap Clip', format: 'Video · 1m 20s', published: '4 days ago', reach: 12100, engagementRate: 3.9, completionPct: 54 },
      { id: 'fb-3', title: 'Approval Pipeline Infographic', format: 'Image · Carousel', published: '6 days ago', reach: 10900, engagementRate: 3.6, completionPct: 52 },
    ],
  },
  {
    id: 'x',
    rackLabel: 'SRV-X',
    name: 'X',
    handle: '@sike_hq',
    ownerCode: 'E15',
    cadence: '3 threads · 10 notes / wk',
    healthGaugePct: 81,
    engagementGaugePct: 76,
    retentionGaugePct: 74,
    consistencyGaugePct: 88,
    series: {
      '7d': [
        { label: 'Mon', reach: 15200, engagement: 4.8, followers: 124, watchHours: 165 },
        { label: 'Tue', reach: 18600, engagement: 5.3, followers: 162, watchHours: 204 },
        { label: 'Wed', reach: 21400, engagement: 5.7, followers: 198, watchHours: 238 },
        { label: 'Thu', reach: 19300, engagement: 5.2, followers: 171, watchHours: 215 },
        { label: 'Fri', reach: 24500, engagement: 6.1, followers: 229, watchHours: 274 },
        { label: 'Sat', reach: 20200, engagement: 5.4, followers: 184, watchHours: 225 },
        { label: 'Sun', reach: 23100, engagement: 5.9, followers: 216, watchHours: 260 },
      ],
      '30d': [
        { label: 'Wk 1', reach: 98400, engagement: 4.7, followers: 820, watchHours: 1060 },
        { label: 'Wk 2', reach: 112600, engagement: 5.0, followers: 960, watchHours: 1215 },
        { label: 'Wk 3', reach: 129800, engagement: 5.3, followers: 1140, watchHours: 1410 },
        { label: 'Wk 4', reach: 142300, engagement: 5.5, followers: 1284, watchHours: 1581 },
      ],
      '90d': [
        { label: 'M1', reach: 332000, engagement: 4.4, followers: 2760, watchHours: 3610 },
        { label: 'M2', reach: 404000, engagement: 4.9, followers: 3440, watchHours: 4380 },
        { label: 'M3', reach: 483100, engagement: 5.3, followers: 4204, watchHours: 5266 },
      ],
    },
    summaryDelta: {
      '7d': { reachTotal: 142300, reachDeltaPct: 12.1, avgEngagement: 5.49, engagementDeltaPct: 0.5, netFollowers: 1284, followerDeltaPct: 14.9, watchTotal: 1581, watchDeltaPct: 11.2 },
      '30d': { reachTotal: 483100, reachDeltaPct: 17.8, avgEngagement: 5.13, engagementDeltaPct: 0.7, netFollowers: 4204, followerDeltaPct: 20.3, watchTotal: 5266, watchDeltaPct: 16.4 },
      '90d': { reachTotal: 1219100, reachDeltaPct: 27.4, avgEngagement: 4.87, engagementDeltaPct: 0.9, netFollowers: 10404, followerDeltaPct: 25.8, watchTotal: 13256, watchDeltaPct: 22.7 },
    },
    recentContent: [
      { id: 'x-1', title: 'Thread: Glassmorphic Control Architecture', format: 'Thread · 9 posts', published: '1 day ago', reach: 34200, engagementRate: 6.4, completionPct: 79 },
      { id: 'x-2', title: 'Thread: Zero-Budget Prototype Notes', format: 'Thread · 7 posts', published: '3 days ago', reach: 28900, engagementRate: 5.8, completionPct: 75 },
      { id: 'x-3', title: 'Daily Server Wing Build Log', format: 'Post · Media', published: '5 days ago', reach: 19400, engagementRate: 4.9, completionPct: 68 },
    ],
  },
];

export function formatCompactNumber(val: number): string {
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return String(val);
}

export function formatMetricValue(key: AnalyticsMetricKey, val: number): string {
  if (key === 'engagement') return `${val.toFixed(1)}%`;
  if (key === 'watchHours') return `${formatCompactNumber(val)} h`;
  return formatCompactNumber(val);
}
