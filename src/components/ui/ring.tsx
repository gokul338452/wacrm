import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Whole percent of `total`. A small but real share reads "<1%", not "0%". */
export function percent(part: number, total: number): string {
  if (total <= 0 || part <= 0) return '0%';
  const p = (part / total) * 100;
  if (p < 1) return '<1%';
  return `${p < 100 ? Math.min(99, Math.round(p)) : 100}%`;
}

const R = 16;
const LENGTH = 2 * Math.PI * R;

/** Donut for one share of a whole. `color` is a text-* class; the label in the middle keeps the normal text colour. */
export function Ring({ part, total, color = 'text-primary', label, center, className }: {
  part: number; total: number; color?: string; label: string; center?: ReactNode; className?: string;
}) {
  const share = total > 0 ? Math.min(1, Math.max(0, part / total)) : 0;
  return (
    <span role="img" aria-label={label} title={label} className={cn('relative inline-flex size-14 shrink-0 items-center justify-center', className)}>
      <svg viewBox="0 0 40 40" aria-hidden className="absolute inset-0 size-full -rotate-90">
        <circle cx="20" cy="20" r={R} fill="none" strokeWidth="4.5" className="stroke-border" />
        {share > 0 && <circle cx="20" cy="20" r={R} fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap={share < 1 ? 'round' : 'butt'} strokeDasharray={`${share * LENGTH} ${LENGTH}`} className={color} />}
      </svg>
      <span aria-hidden className="relative text-xs font-bold text-foreground tabular-nums">{center ?? percent(part, total)}</span>
    </span>
  );
}
