import type { Member } from '../types';
import { initials, STATUS_RING_COLOR, TEAM_AVATAR_BG, timeAgo } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface MemberCardProps {
  member: Member;
  isMine: boolean;
  isFlashing: boolean;
  nowMs: number;
  viewMode: 'grid' | 'list';
}

export function MemberCard({ member, isMine, isFlashing, nowMs, viewMode }: MemberCardProps) {
  const avatarBg = TEAM_AVATAR_BG[member.team.toLowerCase()] ?? 'bg-[#4f5d70]';
  const ringClass = STATUS_RING_COLOR[member.status];

  if (viewMode === 'list') {
    return (
      <li
        className={`flex flex-col gap-3 border-b border-hairline px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between ${
          isMine ? 'bg-[#f4f8fc]' : 'bg-surface hover:bg-[#fafbfc]'
        } ${isFlashing ? 'member-flash' : ''}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold text-white ring-2 ring-offset-2 ring-offset-surface ${avatarBg} ${ringClass}`}
          >
            {initials(member.name)}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="truncate text-sm font-semibold text-ink">{member.name}</h3>
              {isMine && (
                <span className="text-xs font-semibold text-accent">You</span>
              )}
              <span className="text-xs text-muted" aria-hidden="true">·</span>
              <span className="text-xs text-muted">{member.team}</span>
            </div>
            <p className="truncate text-xs text-muted">
              {member.role}
              {member.note ? ` — ${member.note}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pl-13 sm:shrink-0 sm:justify-end sm:pl-0">
          <StatusBadge status={member.status} />
          <span className="w-28 text-right font-mono text-xs tabular-nums text-muted">
            {timeAgo(member.updatedAt, nowMs)}
          </span>
        </div>
      </li>
    );
  }

  return (
    <li
      className={`flex h-full flex-col rounded-xl border bg-surface p-4 transition-colors ${
        isMine ? 'border-accent' : 'border-hairline hover:border-[#c3ccd6]'
      } ${isFlashing ? 'member-flash' : ''}`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-bold text-white ring-2 ring-offset-2 ring-offset-surface ${avatarBg} ${ringClass}`}
        >
          {initials(member.name)}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate text-[0.95rem] font-semibold leading-snug text-ink">
              {member.name}
            </h3>
            {isMine && (
              <span className="shrink-0 text-xs font-semibold text-accent">You</span>
            )}
          </div>
          <p className="truncate text-xs text-muted">{member.role}</p>

          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge status={member.status} />
            <span className="text-xs text-muted" aria-hidden="true">·</span>
            <span className="text-xs font-medium text-muted">{member.team}</span>
          </div>
        </div>
      </div>

      {member.note ? (
        <p className="mt-3 break-words rounded-lg bg-canvas px-3 py-2 text-sm leading-snug text-ink">
          {member.note}
        </p>
      ) : null}

      <p className="mt-auto pt-3 font-mono text-[11px] tabular-nums text-muted">
        Updated {timeAgo(member.updatedAt, nowMs)}
      </p>
    </li>
  );
}
