import { type KeyboardEvent } from 'react';
import { Check, CheckCircle2, Clock, MinusCircle } from 'lucide-react';
import type { Member, MemberStatus } from '../types';
import { STATUS_LABELS, STATUS_ORDER } from '../utils/format';

interface MyStatusPanelProps {
  members: Member[];
  myId: string;
  noteDraft: string;
  saving: boolean;
  feedback: { text: string; isError: boolean } | null;
  onSelectMember: (id: string) => void;
  onNoteChange: (value: string) => void;
  onUpdateStatus: (status: MemberStatus) => void;
}

const MAX_NOTE = 80;

export function MyStatusPanel({
  members,
  myId,
  noteDraft,
  saving,
  feedback,
  onSelectMember,
  onNoteChange,
  onUpdateStatus,
}: MyStatusPanelProps) {
  const mine = members.find((m) => m.id === myId) ?? null;
  const noteDirty = Boolean(mine) && noteDraft.replace(/\s+/g, ' ').trim() !== (mine?.note ?? '');

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && mine && !saving) {
      event.preventDefault();
      onUpdateStatus(mine.status);
    }
  };

  const renderToggleIcon = (status: MemberStatus) => {
    if (status === 'available') return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
    if (status === 'busy') return <MinusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />;
    return <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />;
  };

  const activeClasses: Record<MemberStatus, string> = {
    available: 'bg-available text-white hover:bg-available',
    busy: 'bg-busy text-white hover:bg-busy',
    away: 'bg-away text-white hover:bg-away',
  };

  return (
    <section
      aria-labelledby="my-status-title"
      className="rounded-xl border border-hairline bg-surface p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="my-status-title" className="text-base font-semibold text-ink">
          Your status
        </h2>
        {mine ? (
          <span className="text-xs text-muted">
            Currently <strong className="font-semibold text-ink">{STATUS_LABELS[mine.status]}</strong>
          </span>
        ) : (
          <span className="text-xs text-muted">Select your name to toggle availability</span>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end">
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted lg:w-56 lg:shrink-0">
          <span>I am</span>
          <select
            id="me-select"
            value={myId}
            onChange={(e) => onSelectMember(e.target.value)}
            className="h-10 rounded-lg border border-hairline bg-white px-3 text-sm font-medium text-ink transition-colors focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/25"
          >
            <option value="">Choose your name</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.team})
              </option>
            ))}
          </select>
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-muted">Status</span>
          <div
            role="group"
            aria-label="Set your availability status"
            className="inline-flex h-10 overflow-hidden rounded-lg border border-hairline bg-white"
          >
            {STATUS_ORDER.map((status, idx) => {
              const pressed = Boolean(mine) && mine?.status === status;
              return (
                <button
                  key={status}
                  type="button"
                  disabled={!mine || saving}
                  aria-pressed={pressed}
                  onClick={() => onUpdateStatus(status)}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3.5 text-sm font-semibold transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:text-[#a0aab5] sm:flex-none ${
                    idx > 0 ? 'border-l border-hairline' : ''
                  } ${
                    pressed ? activeClasses[status] : 'text-ink hover:bg-canvas'
                  }`}
                >
                  {renderToggleIcon(status)}
                  <span>{STATUS_LABELS[status]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1.5">
          <label htmlFor="status-note" className="flex items-center justify-between text-xs font-semibold text-muted">
            <span>Status note</span>
            <span className="font-mono font-normal tabular-nums">
              {noteDraft.length} / {MAX_NOTE}
            </span>
          </label>
          <div className="flex gap-2">
            <input
              id="status-note"
              type="text"
              value={noteDraft}
              maxLength={MAX_NOTE}
              disabled={!mine || saving}
              autoComplete="off"
              placeholder={mine ? 'For example: back at 3 pm' : 'Choose your name first'}
              onChange={(e) => onNoteChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className="h-10 min-w-0 flex-1 rounded-lg border border-hairline bg-white px-3 text-sm font-normal text-ink placeholder:text-[#8b96a3] transition-colors focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent/25 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted"
            />
            {mine && (
              <button
                type="button"
                disabled={saving || !noteDirty}
                onClick={() => onUpdateStatus(mine.status)}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:bg-[#c8d2dc] disabled:text-white"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'Saving' : 'Save note'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <p
        role="status"
        aria-live="polite"
        className={`mt-3 min-h-[1.25rem] text-xs font-semibold ${
          feedback?.isError ? 'text-busy' : 'text-available'
        }`}
      >
        {feedback?.text ?? ''}
      </p>
    </section>
  );
}
