import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, List, RefreshCw, Search, X } from 'lucide-react';
import { MemberCard } from './components/MemberCard';
import { MyStatusPanel } from './components/MyStatusPanel';
import { SummaryStrip } from './components/SummaryStrip';
import type { LiveConnectionState, Member, MemberStatus, Summary } from './types';
import { STATUS_LABELS, STATUS_ORDER } from './utils/format';

const STORAGE_KEY = 'memberId';

const LIVE_LABELS: Record<LiveConnectionState, string> = {
  live: 'Live',
  reconnecting: 'Reconnecting...',
  off: 'Connecting...',
};

export default function App() {
  const [members, setMembers] = useState<Member[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [myId, setMyId] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [noteDraft, setNoteDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const [statusFilter, setStatusFilter] = useState<MemberStatus | 'all'>('all');
  const [teamFilter, setTeamFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [liveState, setLiveState] = useState<LiveConnectionState>('off');
  const [flashingIds, setFlashingIds] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const myIdRef = useRef(myId);
  myIdRef.current = myId;
  const flashTimersRef = useRef<Map<string, number>>(new Map());
  const noteInitializedRef = useRef(false);

  const flashMember = useCallback((id: string) => {
    setFlashingIds((prev) => ({ ...prev, [id]: true }));
    const existing = flashTimersRef.current.get(id);
    if (existing) window.clearTimeout(existing);
    const timer = window.setTimeout(() => {
      setFlashingIds((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      flashTimersRef.current.delete(id);
    }, 700);
    flashTimersRef.current.set(id, timer);
  }, []);

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch('/api/summary');
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as Summary;
      setSummary(data);
    } catch {
      setSummary(null);
    }
  }, []);

  const loadMembers = useCallback(async () => {
    try {
      const res = await fetch('/api/members');
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as Member[];
      setMembers(data);
      setLoadError(null);

      if (!noteInitializedRef.current) {
        noteInitializedRef.current = true;
        const mine = data.find((m) => m.id === myIdRef.current);
        if (mine) setNoteDraft(mine.note);
      }
    } catch {
      setLoadError('Could not load the team. Please check that the server is running and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  const upsertMember = useCallback(
    (incoming: Member, shouldFlash = true) => {
      setMembers((prev) => {
        const idx = prev.findIndex((m) => m.id === incoming.id);
        let next: Member[];
        if (idx === -1) {
          next = [...prev, incoming];
        } else {
          next = prev.slice();
          next[idx] = incoming;
        }
        next.sort((a, b) => a.name.localeCompare(b.name));
        return next;
      });

      if (incoming.id === myIdRef.current) {
        setNoteDraft(incoming.note);
      }
      if (shouldFlash) {
        flashMember(incoming.id);
      }
      void loadSummary();
    },
    [flashMember, loadSummary]
  );

  // Initial load & live SSE connection with automatic reconnect and catch-up.
  useEffect(() => {
    void loadMembers();
    void loadSummary();

    const source = new EventSource('/api/events');

    source.addEventListener('open', () => {
      setLiveState('live');
      void loadMembers();
      void loadSummary();
    });

    source.addEventListener('status', (event) => {
      try {
        const updated = JSON.parse((event as MessageEvent).data) as Member;
        if (updated && typeof updated.id === 'string') {
          upsertMember(updated, true);
        }
      } catch {
        // Ignore malformed event payloads.
      }
    });

    source.addEventListener('error', () => {
      setLiveState('reconnecting');
    });

    const relativeTimer = window.setInterval(() => setNowMs(Date.now()), 30000);
    const timers = flashTimersRef.current;

    return () => {
      source.close();
      window.clearInterval(relativeTimer);
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, [loadMembers, loadSummary, upsertMember]);

  const handleSelectMe = useCallback(
    (id: string) => {
      setMyId(id);
      try {
        localStorage.setItem(STORAGE_KEY, id);
      } catch {
        // Ignore storage quota / privacy mode failures.
      }
      const mine = members.find((m) => m.id === id);
      setNoteDraft(mine ? mine.note : '');
      setFeedback(null);
    },
    [members]
  );

  const handleUpdateMyStatus = useCallback(
    async (status: MemberStatus) => {
      if (!myId) return;
      setSaving(true);
      setFeedback(null);
      try {
        const res = await fetch(`/api/members/${encodeURIComponent(myId)}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, note: noteDraft }),
        });

        let payload: { error?: string } & Partial<Member> = {};
        try {
          payload = (await res.json()) as { error?: string } & Partial<Member>;
        } catch {
          payload = {};
        }

        if (!res.ok) {
          setFeedback({
            text: payload.error || 'Could not update status. Please try again.',
            isError: true,
          });
          return;
        }

        if (payload.id) {
          upsertMember(payload as Member, true);
        }
        setFeedback({ text: 'Status updated.', isError: false });
      } catch {
        setFeedback({
          text: 'Could not reach the server. Please try again.',
          isError: true,
        });
      } finally {
        setSaving(false);
      }
    },
    [myId, noteDraft, upsertMember]
  );

  const visibleMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (teamFilter !== 'all' && m.team !== teamFilter) return false;
      if (query) {
        const haystack = `${m.name} ${m.role} ${m.team} ${m.note}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [members, statusFilter, teamFilter, searchQuery]);

  const hasActiveFilters = statusFilter !== 'all' || teamFilter !== 'all' || searchQuery.trim().length > 0;

  const clearFilters = () => {
    setStatusFilter('all');
    setTeamFilter('all');
    setSearchQuery('');
  };

  const liveDotClass =
    liveState === 'live'
      ? 'bg-available ring-4 ring-available-soft'
      : liveState === 'reconnecting'
      ? 'bg-[#c9971a] ring-4 ring-away-soft'
      : 'bg-[#9aa5b1]';

  const liveTextClass =
    liveState === 'live'
      ? 'text-available'
      : liveState === 'reconnecting'
      ? 'text-away'
      : 'text-muted';

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-[2.15rem]">
              Team Pulse
            </h1>
            <p className="mt-1 text-sm text-muted sm:text-[0.95rem]">
              Live availability for everyone on the team. Status changes sync to every open screen at once.
            </p>
          </div>

          <div
            role="status"
            aria-live="polite"
            className="inline-flex shrink-0 items-center gap-2.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-xs font-semibold"
          >
            <span className={`h-2 w-2 rounded-full transition-colors ${liveDotClass}`} aria-hidden="true" />
            <span className={`whitespace-nowrap ${liveTextClass}`}>{LIVE_LABELS[liveState]}</span>
          </div>
        </header>

        <main className="mt-6 space-y-6">
          {/* Summary KPI strip */}
          <SummaryStrip
            summary={summary}
            activeFilter={statusFilter}
            onSelectStatus={setStatusFilter}
          />

          {/* Your status control panel */}
          <MyStatusPanel
            members={members}
            myId={myId}
            noteDraft={noteDraft}
            saving={saving}
            feedback={feedback}
            onSelectMember={handleSelectMe}
            onNoteChange={setNoteDraft}
            onUpdateStatus={handleUpdateMyStatus}
          />

          {/* Team Directory & Filters */}
          <section aria-labelledby="team-section-title" className="space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 id="team-section-title" className="text-lg font-semibold text-ink">
                  Team
                </h2>
                <span className="font-mono text-xs tabular-nums text-muted">
                  {loading
                    ? 'Loading...'
                    : `${visibleMembers.length} of ${members.length} shown`}
                </span>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                {/* Status filter tabs */}
                <div
                  role="group"
                  aria-label="Filter by status"
                  className="inline-flex rounded-lg border border-hairline bg-surface p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={statusFilter === 'all'}
                    onClick={() => setStatusFilter('all')}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      statusFilter === 'all'
                        ? 'bg-ink text-white'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    Everyone
                  </button>
                  {STATUS_ORDER.map((status) => (
                    <button
                      key={status}
                      type="button"
                      aria-pressed={statusFilter === status}
                      onClick={() => setStatusFilter(status)}
                      className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                        statusFilter === status
                          ? 'bg-ink text-white'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {STATUS_LABELS[status]}
                    </button>
                  ))}
                </div>

                {/* Team dropdown */}
                <label className="sr-only" htmlFor="team-filter">
                  Filter by team
                </label>
                <select
                  id="team-filter"
                  value={teamFilter}
                  onChange={(e) => setTeamFilter(e.target.value)}
                  className="h-9 rounded-lg border border-hairline bg-surface px-3 text-xs font-semibold text-ink transition-colors focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent/25"
                >
                  <option value="all">
                    All teams{summary ? ` (${summary.available} of ${summary.total} available)` : ''}
                  </option>
                  {summary?.teams.map((t) => (
                    <option key={t.team} value={t.team}>
                      {t.team} ({t.available} of {t.total} available)
                    </option>
                  ))}
                </select>

                {/* Search box */}
                <div className="relative flex-1 sm:w-48 sm:flex-none">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, role..."
                    aria-label="Search team members"
                    className="h-9 w-full rounded-lg border border-hairline bg-surface pl-8 pr-7 text-xs text-ink placeholder:text-[#8b96a3] transition-colors focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent/25"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Grid / List toggle */}
                <div
                  role="group"
                  aria-label="View layout"
                  className="hidden items-center rounded-lg border border-hairline bg-surface p-0.5 sm:inline-flex"
                >
                  <button
                    type="button"
                    aria-label="Grid view"
                    aria-pressed={viewMode === 'grid'}
                    onClick={() => setViewMode('grid')}
                    className={`rounded-md p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      viewMode === 'grid' ? 'bg-canvas text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="List view"
                    aria-pressed={viewMode === 'list'}
                    onClick={() => setViewMode('list')}
                    className={`rounded-md p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                      viewMode === 'list' ? 'bg-canvas text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            {/* Load error */}
            {loadError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-busy/30 bg-busy-soft px-4 py-3 text-sm text-busy"
              >
                <span className="font-medium">{loadError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    void loadMembers();
                    void loadSummary();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-busy border border-busy/25 hover:bg-canvas"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {/* Loading skeletons */}
            {loading && !loadError && (
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading team members">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <li
                    key={idx}
                    className="h-[118px] animate-pulse rounded-xl border border-hairline bg-surface p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-11 w-11 shrink-0 rounded-full bg-canvas" />
                      <div className="flex-1 space-y-2 pt-1">
                        <div className="h-3.5 w-2/3 rounded bg-canvas" />
                        <div className="h-2.5 w-1/2 rounded bg-canvas" />
                        <div className="h-4 w-20 rounded bg-canvas" />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* Empty filtered state */}
            {!loading && !loadError && visibleMembers.length === 0 && (
              <div className="rounded-xl border border-dashed border-hairline bg-surface px-6 py-12 text-center">
                <p className="text-sm font-semibold text-ink">Nobody matches these filters.</p>
                <p className="mt-1 text-xs text-muted">
                  Try clearing your search or choosing a different status or team.
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-4 inline-flex items-center rounded-lg border border-hairline bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}

            {/* Member Grid or List */}
            {!loading && !loadError && visibleMembers.length > 0 && (
              viewMode === 'grid' ? (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleMembers.map((member) => (
                    <MemberCard
                      key={member.id}
                      member={member}
                      isMine={member.id === myId}
                      isFlashing={Boolean(flashingIds[member.id])}
                      nowMs={nowMs}
                      viewMode="grid"
                    />
                  ))}
                </ul>
              ) : (
                <ul className="overflow-hidden rounded-xl border border-hairline bg-surface">
                  {visibleMembers.map((member) => (
                    <MemberCard
                      key={member.id}
                      member={member}
                      isMine={member.id === myId}
                      isFlashing={Boolean(flashingIds[member.id])}
                      nowMs={nowMs}
                      viewMode="list"
                    />
                  ))}
                </ul>
              )
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
