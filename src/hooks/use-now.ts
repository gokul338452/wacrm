'use client';

import { useSyncExternalStore } from 'react';

const STEP = 15_000;
let now = Date.now();
let timer: number | undefined;
const listeners = new Set<() => void>();
const tick = () => { now = Date.now(); listeners.forEach((l) => l()); };
// Phones stop timers in the background, so look at the clock again on return.
const onShow = () => { if (!document.hidden) tick(); };

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    timer = window.setInterval(tick, STEP);
    document.addEventListener('visibilitychange', onShow);
    queueMicrotask(tick);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { window.clearInterval(timer); document.removeEventListener('visibilitychange', onShow); }
  };
}
const read = () => now;

/** The live time, moved on every 15 seconds. One clock for the whole page. */
export const useNow = (): Date => new Date(useSyncExternalStore(subscribe, read, read));
