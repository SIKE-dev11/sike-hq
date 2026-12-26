import { SocialServerStation } from '../types/sike';

/**
 * Exactly five approved social platform server identities for the
 * Social Media Server Room. Threads is intentionally excluded.
 * All stations are strictly NOT connected in this frontend prototype.
 */
export const SOCIAL_SERVER_STATIONS: SocialServerStation[] = [
  {
    id: 'youtube',
    name: 'YouTube',
    handlePlaceholder: 'Channel not connected',
    rackLabel: 'SRV-YT',
    connectionStatus: 'Not connected',
    demoModeNote: 'Demonstration rack placeholder. No YouTube API or OAuth connected.',
    capabilities: ['Video packaging staging', 'Metadata checklist', 'Manual review handoff'],
    accentHex: '#EF4444',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    handlePlaceholder: 'Account not connected',
    rackLabel: 'SRV-IG',
    connectionStatus: 'Not connected',
    demoModeNote: 'Demonstration rack placeholder. No Instagram API or publishing enabled.',
    capabilities: ['Reel draft checklist', 'Caption preview', 'Approval queue routing'],
    accentHex: '#E1306C',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    handlePlaceholder: 'Account not connected',
    rackLabel: 'SRV-TT',
    connectionStatus: 'Not connected',
    demoModeNote: 'Demonstration rack placeholder. No TikTok integration connected.',
    capabilities: ['Short-form hook notes', 'Aspect-ratio QA', 'Schedule staging'],
    accentHex: '#22D3EE',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    handlePlaceholder: 'Page not connected',
    rackLabel: 'SRV-FB',
    connectionStatus: 'Not connected',
    demoModeNote: 'Demonstration rack placeholder. No Facebook Graph API connected.',
    capabilities: ['Post draft review', 'Community draft triage', 'Approval verification'],
    accentHex: '#3B82F6',
  },
  {
    id: 'x',
    name: 'X',
    handlePlaceholder: 'Handle not connected',
    rackLabel: 'SRV-X',
    connectionStatus: 'Not connected',
    demoModeNote: 'Demonstration rack placeholder. No X API credentials configured.',
    capabilities: ['Thread outline preview', 'Reply draft staging', 'Owner sign-off gate'],
    accentHex: '#E2E8F0',
  },
];
