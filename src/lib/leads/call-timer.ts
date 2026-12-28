// Measures how long someone is away from the CRM after pressing Call. A web page cannot read the
// phone's call log, so this is only the time until they are back, ringing included.
const KEY = 'crm-call';
const LEAVE_WITHIN = 60_000; // The dialer opens soon after the tap, or no call was made.
export interface PendingCall { lead: string; tapped: number; left?: number }

/** What the page being hidden or shown does to a pending call. */
export function moveCall(call: PendingCall, hidden: boolean, now: number): { call: PendingCall | null; seconds?: number } {
  if (hidden) return call.left ? { call } : now - call.tapped <= LEAVE_WITHIN ? { call: { ...call, left: now } } : { call: null };
  if (!call.left) return { call: now - call.tapped <= LEAVE_WITHIN ? call : null };
  return { call: null, seconds: Math.round((now - call.left) / 1000) };
}

const save = (call: PendingCall | null) => {
  try { if (call) localStorage.setItem(KEY, JSON.stringify(call)); else localStorage.removeItem(KEY); } catch { /* storage is off */ }
};
const read = (): PendingCall | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as PendingCall | null; } catch { return null; }
};

export const startCall = (lead: string) => save({ lead, tapped: Date.now() });

/** Watches for the return. Phones may reload the page during a call, so it also looks once at the start. */
export function watchCalls(onReturn: (lead: string, seconds: number) => void): () => void {
  const check = () => {
    const call = read();
    if (!call) return;
    const next = moveCall(call, document.hidden, Date.now());
    save(next.call);
    if (next.seconds) onReturn(call.lead, next.seconds);
  };
  check();
  document.addEventListener('visibilitychange', check);
  return () => document.removeEventListener('visibilitychange', check);
}
