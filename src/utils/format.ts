import type { MemberStatus } from '../types';

export const STATUS_ORDER: readonly MemberStatus[] = ['available', 'busy', 'away'];

export const STATUS_LABELS: Record<MemberStatus, string> = {
  available: 'Available',
  busy: 'Busy',
  away: 'Away',
};

export const STATUS_DESCRIPTIONS: Record<MemberStatus, string> = {
  available: 'Open for chats & pairing',
  busy: 'In focus or meetings',
  away: 'Stepped out or offline',
};

export const TEAM_AVATAR_BG: Record<string, string> = {
  design: 'bg-[#6351c4]',
  engineering: 'bg-[#2663a3]',
  support: 'bg-[#1a7f78]',
  marketing: 'bg-[#a66d18]',
};

export const STATUS_RING_COLOR: Record<MemberStatus, string> = {
  available: 'ring-available',
  busy: 'ring-busy',
  away: 'ring-away',
};

export const STATUS_DOT_COLOR: Record<MemberStatus, string> = {
  available: 'bg-available',
  busy: 'bg-busy',
  away: 'bg-away',
};

export const STATUS_BAR_COLOR: Record<MemberStatus, string> = {
  available: 'bg-available',
  busy: 'bg-busy',
  away: 'bg-away',
};

export const STATUS_TEXT_COLOR: Record<MemberStatus, string> = {
  available: 'text-available',
  busy: 'text-busy',
  away: 'text-away',
};

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(iso: string, nowMs: number = Date.now()): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return 'just now';
  const minutes = Math.round((nowMs - parsed) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return relative.format(-minutes, 'minute');
  if (minutes < 1440) return relative.format(-Math.round(minutes / 60), 'hour');
  return relative.format(-Math.round(minutes / 1440), 'day');
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
