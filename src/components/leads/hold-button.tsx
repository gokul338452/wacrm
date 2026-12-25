'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const HOLD_MS = 900;

/** Runs only after being held down, so a stray tap cannot do harm. */
export function HoldButton({ onHold, children, className }: { onHold: () => void; children: ReactNode; className?: string }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  const start = () => {
    if (timer.current) return;
    setHolding(true);
    timer.current = window.setTimeout(() => { stop(); onHold(); }, HOLD_MS);
  };
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  return (
    <button
      type="button"
      title="Press and hold"
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); start(); } }}
      onKeyUp={stop}
      onContextMenu={(e) => e.preventDefault()}
      className={cn('relative touch-none overflow-hidden rounded-lg border border-destructive/40 max-md:min-h-11 px-3 py-2 text-sm font-medium text-destructive select-none', className)}
    >
      <span aria-hidden className={cn('absolute inset-y-0 left-0 bg-destructive/25', holding ? 'w-full transition-[width] ease-linear' : 'w-0')} style={{ transitionDuration: `${HOLD_MS}ms` }} />
      <span className="relative">{holding ? 'Keep holding…' : children}</span>
    </button>
  );
}
