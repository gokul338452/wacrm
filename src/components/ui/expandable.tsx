'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Tells whether any [data-clamp] text inside `ref` is cut off, so the control
 * to show all of it appears only when there is more to see.
 */
export function useExpand<T extends HTMLElement>(content: string) {
  const ref = useRef<T>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const box = ref.current;
    if (!box || open) return;
    const measure = () => setCut([...box.querySelectorAll('[data-clamp]')].some((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1));
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    measure();
    return () => watch.disconnect();
  }, [open, content]);
  return { ref, open, canExpand: open || cut, toggle: () => setOpen((o) => !o) };
}

/** Small to look at, at least 44px to tap. */
export function MoreButton({ open, onClick, className }: { open: boolean; onClick: () => void; className?: string }) {
  return (
    <button type="button" aria-expanded={open} onClick={onClick}
      className={cn('relative inline-flex shrink-0 items-center gap-0.5 rounded text-xs font-medium text-primary outline-none after:absolute after:-inset-x-2 after:-inset-y-3.5 focus-visible:ring-3 focus-visible:ring-ring/50', className)}>
      {open ? 'Less' : 'More'}<ChevronDown aria-hidden className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
    </button>
  );
}

/** Long text cut to three lines with a control to open it in place. */
export function ExpandableText({ text, className }: { text: string; className?: string }) {
  const { ref, open, canExpand, toggle } = useExpand<HTMLDivElement>(text);
  return (
    <div ref={ref} className="min-w-0">
      <span data-clamp className={cn('[overflow-wrap:anywhere] whitespace-pre-wrap', open ? 'block' : 'line-clamp-3', className)}>{text}</span>
      {canExpand && <MoreButton open={open} onClick={toggle} className="my-1" />}
    </div>
  );
}
