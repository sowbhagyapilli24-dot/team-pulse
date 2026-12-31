import { CheckCircle2, Clock, MinusCircle } from 'lucide-react';
import type { MemberStatus } from '../types';
import { STATUS_LABELS } from '../utils/format';

interface StatusBadgeProps {
  status: MemberStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === 'available') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-available-soft px-2 py-0.5 text-xs font-semibold text-available">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{STATUS_LABELS.available}</span>
      </span>
    );
  }

  if (status === 'busy') {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-busy-soft px-2 py-0.5 text-xs font-semibold text-busy">
        <MinusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{STATUS_LABELS.busy}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-away-soft px-2 py-0.5 text-xs font-semibold text-away">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{STATUS_LABELS.away}</span>
    </span>
  );
}
