-- Auth emails (password reset, invite sign-up, email change) go out from the
-- business Gmail instead of Supabase's built-in mailer, which sends only two
-- emails an hour.
--
-- Supabase Auth calls public.send_auth_email() as its "Send Email" hook. The
-- hook queues the email here and wakes the mail relay with nothing but the
-- row's random id. The relay collects the email once from the auth-mail edge
-- function and hands it to the Google Apps Script mailer. No shared key is
-- needed: an id cannot be guessed, works once, and only for ten minutes.

create extension if not exists pg_net;

create table if not exists public.auth_mail_outbox (
  id          uuid primary key default gen_random_uuid(),
  to_email    text not null,
  action      text not null,
  token       text,
  token_hash  text,
  redirect_to text,
  status      text not null default 'pending'
              check (status in ('pending', 'claimed', 'sent', 'failed')),
  error       text,
  created_at  timestamptz not null default now(),
  claimed_at  timestamptz,
  sent_at     timestamptz
);

create index if not exists idx_auth_mail_outbox_recent
  on public.auth_mail_outbox (created_at desc);

-- Server only: RLS on with no policies, and no table rights for app users.
alter table public.auth_mail_outbox enable row level security;
revoke all on public.auth_mail_outbox from anon, authenticated;

create or replace function public.send_auth_email(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_relay   constant text := 'https://dwbevkoojcxepmxisynu.supabase.co/functions/v1/crm-auth-relay';
  v_data    jsonb := event -> 'email_data';
  v_action  text  := v_data ->> 'email_action_type';
  v_email   text  := event -> 'user' ->> 'email';
  v_new     text  := event -> 'user' ->> 'new_email';
  v_target  text  := coalesce(v_data ->> 'redirect_to', '');
  v_invite  text;
  v_id      uuid;
begin
  if v_action not in ('signup', 'invite', 'magiclink', 'recovery', 'email_change', 'reauthentication') then
    return '{}'::jsonb;  -- security notices: nothing to send
  end if;

  -- Joining is by invite only. A sign-up email is sent only when the person
  -- came from a /join/<token> link that is still open.
  if v_action = 'signup' then
    v_invite := substring(
      replace(replace(v_target, '%2F', '/'), '%2f', '/') from '/join/([A-Za-z0-9_-]{20,})'
    );
    if v_invite is null or not exists (
      select 1 from public.account_invitations i
      where i.token_hash = encode(sha256(convert_to(v_invite, 'UTF8')), 'hex')
        and i.accepted_at is null
        and i.expires_at > now()
    ) then
      return jsonb_build_object('error', jsonb_build_object(
        'http_code', 403,
        'message', 'Sign-up is by invite only. Ask your admin for an invite link.'));
    end if;
  end if;

  -- The Gmail account has a daily limit shared with the other CRM emails.
  if (select count(*) from public.auth_mail_outbox o
      where o.created_at > now() - interval '1 day') >= 40
     or (select count(*) from public.auth_mail_outbox o
         where lower(o.to_email) = lower(v_email)
           and o.created_at > now() - interval '1 hour') >= 6 then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 429,
      'message', 'Too many emails sent. Please try again later.'));
  end if;

  if v_action = 'email_change' and coalesce(v_new, '') <> '' then
    -- Supabase pairs token_hash with the new address and token_hash_new with
    -- the current one (the names are reversed; see the Send Email hook docs).
    if coalesce(v_data ->> 'token_hash_new', '') <> '' then
      insert into public.auth_mail_outbox (to_email, action, token_hash, redirect_to)
      values (v_email, v_action, v_data ->> 'token_hash_new', v_target)
      returning id into v_id;
      perform net.http_post(url := v_relay, body := jsonb_build_object('id', v_id), timeout_milliseconds := 30000);
    end if;
    v_email := v_new;
  end if;

  insert into public.auth_mail_outbox (to_email, action, token, token_hash, redirect_to)
  values (v_email, v_action,
          case when v_action = 'reauthentication' then v_data ->> 'token' end,
          v_data ->> 'token_hash', v_target)
  returning id into v_id;
  perform net.http_post(url := v_relay, body := jsonb_build_object('id', v_id), timeout_milliseconds := 30000);

  -- Keep the log short.
  delete from public.auth_mail_outbox where created_at < now() - interval '30 days';
  return '{}'::jsonb;
end;
$$;

revoke execute on function public.send_auth_email(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.send_auth_email(jsonb) to supabase_auth_admin;
