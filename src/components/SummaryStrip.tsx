import type { MemberStatus, Summary } from '../types';
import { STATUS_BAR_COLOR, STATUS_DESCRIPTIONS, STATUS_DOT_COLOR, STATUS_LABELS, STATUS_ORDER } from '../utils/format';

interface SummaryStripProps {
  summary: Summary | null;
  activeFilter: MemberStatus | 'all';
  onSelectStatus: (status: MemberStatus | 'all') => void;
}

export function SummaryStrip({ summary, activeFilter, onSelectStatus }: SummaryStripProps) {
  const total = summary?.total ?? 0;

  return (
    <section aria-label="Availability summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {STATUS_ORDER.map((status) => {
        const count = summary ? summary[status] : null;
        const pct = summary && total > 0 ? Math.round((summary[status] / total) * 100) : 0;
        const isActive = activeFilter === status;

        return (
          <button
            key={status}
            type="button"
            onClick={() => onSelectStatus(isActive ? 'all' : status)}
            aria-pressed={isActive}
            className={`group flex flex-col justify-between rounded-xl border bg-surface p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              isActive
                ? 'border-accent bg-[#f7fafd]'
                : 'border-hairline hover:border-[#c3ccd6]'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                <span className={`h-2.5 w-2.5 rounded-full ${STATUS_DOT_COLOR[status]}`} aria-hidden="true" />
                {STATUS_LABELS[status]}
              </span>
              <span className="font-mono text-2xl font-semibold leading-none tabular-nums text-ink">
                {count === null ? '—' : count}
              </span>
            </div>

            <div className="mt-3 flex w-full items-center justify-between gap-3 text-xs text-muted">
              <span className="truncate">{STATUS_DESCRIPTIONS[status]}</span>
              <span className="shrink-0 font-mono tabular-nums">
                {summary ? `${pct}%` : '—'}
              </span>
            </div>

            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-canvas" aria-hidden="true">
              <div
                className={`h-full rounded-full transition-all duration-300 ${STATUS_BAR_COLOR[status]}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </button>
        );
      })}
    </section>
  );
}
