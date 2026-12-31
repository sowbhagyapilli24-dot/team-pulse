export type MemberStatus = 'available' | 'busy' | 'away';

export interface Member {
  id: string;
  name: string;
  role: string;
  team: string;
  status: MemberStatus;
  note: string;
  updatedAt: string;
}

export interface TeamSummary {
  team: string;
  available: number;
  total: number;
}

export interface Summary {
  total: number;
  available: number;
  busy: number;
  away: number;
  teams: TeamSummary[];
}

export type LiveConnectionState = 'live' | 'reconnecting' | 'off';
