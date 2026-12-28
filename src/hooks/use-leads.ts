'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { fetchAllPages } from '@/lib/supabase/paged-query';
import { useAuth } from '@/hooks/use-auth';
import { startCall, watchCalls } from '@/lib/leads/call-timer';
import type { Lead } from '@/lib/leads/leads';

export interface Named { id: string; name: string; role?: string }

/** Records that Call or WhatsApp was tapped, trying again after a bad connection. The link itself opens either way. */
export function logContact(leadId: string, kind: 'call' | 'whatsapp', tries = 3) {
  if (kind === 'call' && tries === 3) startCall(leadId);
  void createClient().rpc('log_lead_contact', { p_lead: leadId, p_kind: kind }).then(({ error }) => {
    if (!error) return;
    if (tries > 1) window.setTimeout(() => logContact(leadId, kind, tries - 1), 5000);
    else console.error('[leads] contact not recorded:', error.message);
  });
}

/** Calls a lead route. Returns the problem in plain words, or null when it worked. */
export async function callLeads(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: object): Promise<string | null> {
  try {
    const res = await fetch(`/api/leads${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    if (res.ok) return null;
    return (await res.json().catch(() => null))?.error ?? 'Not saved. Please try again.';
  } catch {
    return 'No connection. Please try again.';
  }
}

/** Leads the signed-in person may see (the database decides), kept live. */
export function useLeads() {
  const { accountId, canManageMembers } = useAuth();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sources, setSources] = useState<Named[]>([]);
  const [reasons, setReasons] = useState<Named[]>([]);
  const [staff, setStaff] = useState<Named[]>([]);
  const timer = useRef<number | null>(null);

  const reload = useCallback(async () => {
    try {
      const rows = await fetchAllPages<Lead>((from, to) =>
        createClient().from('leads').select('*').order('created_at', { ascending: false }).order('id').range(from, to),
      );
      setLeads(rows);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!accountId) return;
    const db = createClient();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
    void db.from('lead_sources').select('id,name').order('name').then((r) => setSources(r.data ?? []));
    void db.from('lost_reasons').select('id,name').order('name').then((r) =>
      setReasons((r.data ?? []).sort((a, b) => Number(a.name === 'Other') - Number(b.name === 'Other'))),
    );
    void fetch('/api/account/members', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setStaff((d.members ?? []).map((m: { user_id: string; full_name: string | null; email?: string; role?: string }) => ({ id: m.user_id, name: m.full_name || m.email || 'Staff', role: m.role }))))
      .catch(() => {});
    const later = () => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void reload(), 500);
    };
    const ch = db.channel(`leads-${Math.random()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, later)
      .subscribe();
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      void db.removeChannel(ch);
    };
  }, [accountId, reload]);

  useEffect(() => watchCalls((lead, seconds) => {
    void createClient().rpc('log_call_return', { p_lead: lead, p_seconds: seconds }).then(({ error }) => {
      if (error) console.error('[leads] call time not recorded:', error.message);
    });
  }), []);

  return { leads, failed, reload, sources, reasons, staff, isAdmin: canManageMembers };
}
