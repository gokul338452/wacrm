// Hands queued auth emails to the mail relay, which sends them from the business Gmail.
// GET  ?id=<uuid>      : gives one queued email, once, if it was queued in the last 10 minutes.
// POST {id, ok, error} : the relay reports whether that email was sent.
// No key is needed: the id is a random value only the database and the relay know.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = 'https://quickenrol-crm.vercel.app';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const COPY: Record<string, { subject: string; line: string; button: string; next: string; type: string }> = {
  recovery: { subject: 'Reset your Q Control CRM to Quickenrol password', line: 'We received a request to reset your password. Press the button below to choose a new one.', button: 'Choose a new password', next: '/reset-password', type: 'recovery' },
  signup: { subject: 'Confirm your Q Control CRM to Quickenrol account', line: 'Press the button below to confirm your email and join the team.', button: 'Confirm my email', next: '/dashboard', type: 'signup' },
  invite: { subject: 'Your Q Control CRM to Quickenrol invite', line: 'You are invited to join Q Control CRM to Quickenrol. Press the button below to start.', button: 'Accept invite', next: '/reset-password', type: 'invite' },
  magiclink: { subject: 'Your Q Control CRM to Quickenrol sign-in link', line: 'Press the button below to sign in.', button: 'Sign in', next: '/dashboard', type: 'magiclink' },
  email_change: { subject: 'Confirm your new email for Q Control CRM to Quickenrol', line: 'Press the button below to confirm the email change on your account.', button: 'Confirm the change', next: '/settings', type: 'email_change' },
};

// The position someone was invited to, worded as on the invitation page.
const POSITION: Record<string, string> = { admin: 'Admin', agent: 'Staff (Agent)', viewer: 'Viewer (read only)' };

// A person signing up from an invitation comes back to /join/<token>. Returns that token, if there is one.
function joinToken(redirectTo: string | null) {
  try {
    const u = new URL(redirectTo || '');
    const m = /^\/join\/([^/?#]+)$/.exec(u.searchParams.get('next') || '');
    return u.origin === SITE && m ? decodeURIComponent(m[1]) : null;
  } catch { return null; }
}

// Only the hash of an invitation token is stored, so look it up the same way.
async function invitedPosition(admin: ReturnType<typeof createClient>, redirectTo: string | null) {
  const token = joinToken(redirectTo);
  if (!token) return null;
  try {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    const hash = [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
    const { data } = await admin.from('account_invitations').select('role').eq('token_hash', hash).maybeSingle();
    return POSITION[String(data?.role)] ?? null;
  } catch { return null; } // The email still goes out, without the position.
}

// The link opens the CRM itself with a one-time token, so it works on any phone or browser.
function link(redirectTo: string, tokenHash: string, c: { next: string; type: string }) {
  let next = c.next;
  try {
    const u = new URL(redirectTo);
    const wanted = u.searchParams.get('next');
    if (u.origin === SITE && wanted && /^\/[^/\\]/.test(wanted)) next = wanted;
  } catch { /* keep the default page */ }
  return `${SITE}/auth/callback?token_hash=${encodeURIComponent(tokenHash)}&type=${c.type}&next=${encodeURIComponent(next)}`;
}

function compose(row: { action: string; token: string | null; token_hash: string | null; redirect_to: string | null }, position: string | null = null) {
  const shell = (inner: string) => `<div style="font-family:Arial,Helvetica,sans-serif;background:#F3F6FB;padding:24px">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;padding:28px;border:1px solid #E3E8F0">
    <div style="margin-bottom:18px"><img src="https://quickenrol.in/crm/logo.png" alt="Quickenrol" height="36" style="display:block;height:36px;width:auto;border:0"></div>
    ${inner}
  </div></div>`;
  const p = 'font-size:15px;color:#1F2937;margin:0 0 20px';
  const small = 'font-size:13px;color:#5A6578;margin:0';
  if (row.action === 'reauthentication') {
    const code = esc(row.token || '');
    return {
      subject: 'Your Q Control CRM to Quickenrol security code',
      html: shell(`<p style="${p}">Use this code to confirm it is you:</p><p style="font-size:26px;font-weight:700;letter-spacing:4px;color:#1F2937;margin:0 0 20px">${code}</p><p style="${small}">If you did not ask for this, you can ignore this email.</p>`),
      text: `Use this code to confirm it is you: ${row.token || ''}\n\nIf you did not ask for this, you can ignore this email.`,
    };
  }
  const base = COPY[row.action];
  if (!base || !row.token_hash) return null;
  const invited = position && (row.action === 'signup' || row.action === 'invite');
  const c = invited ? {
    ...base,
    subject: `You are invited to join Q Control CRM to Quickenrol as ${position}`,
    line: `You are invited to join Q Control CRM to Quickenrol as ${position}. ${row.action === 'signup' ? 'Press the button below to confirm your email and accept.' : 'Press the button below to start.'}`,
  } : base;
  const url = link(row.redirect_to || '', row.token_hash, c);
  const note = 'This link works once and expires soon. If you did not ask for it, you can ignore this email.';
  return {
    subject: c.subject,
    html: shell(`<p style="${p}">${c.line}</p>
    <p style="margin:0 0 20px"><a href="${esc(url)}" style="display:inline-block;background:#2871FA;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">${c.button}</a></p>
    <p style="${small}">${note}</p>`),
    text: `${c.line}\n${url}\n\n${note}`,
  };
}

Deno.serve(async (req: Request) => {
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    if (req.method === 'GET') {
      const id = new URL(req.url).searchParams.get('id') || '';
      if (!UUID.test(id)) return json(400, { ok: false, error: 'bad id' });
      const { data, error } = await admin.from('auth_mail_outbox')
        .update({ status: 'claimed', claimed_at: new Date().toISOString() })
        .eq('id', id).eq('status', 'pending')
        .gt('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString())
        .select('to_email,action,token,token_hash,redirect_to').maybeSingle();
      if (error) return json(500, { ok: false, error: 'could not read the queue' });
      if (!data) return json(404, { ok: false, error: 'not found or already sent' });
      // The one-time token leaves the queue as soon as the email has been handed over.
      await admin.from('auth_mail_outbox').update({ token: null, token_hash: null }).eq('id', id);
      const m = compose(data, await invitedPosition(admin, data.redirect_to));
      if (!m) return json(422, { ok: false, error: 'nothing to send' });
      return json(200, { ok: true, to: data.to_email, ...m });
    }
    if (req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      const id = String(b.id || '');
      if (!UUID.test(id)) return json(400, { ok: false, error: 'bad id' });
      const upd = b.ok
        ? { status: 'sent', sent_at: new Date().toISOString(), error: null }
        : { status: 'failed', error: String(b.error || 'unknown').slice(0, 500) };
      await admin.from('auth_mail_outbox').update(upd).eq('id', id).eq('status', 'claimed');
      return json(200, { ok: true });
    }
    return json(405, { ok: false, error: 'method not allowed' });
  } catch {
    return json(500, { ok: false, error: 'unexpected error' });
  }
});
