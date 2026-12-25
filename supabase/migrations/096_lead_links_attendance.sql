-- Student form links, staff attendance and time in the app.

-- ---- Links ---------------------------------------------------------------
-- Only a hash of the token is stored, so a link can be shown once and replaced, never looked up.
create table public.lead_links(
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  kind text not null check (kind in ('loan', 'approval')),
  token_hash text not null unique,
  created_by uuid, created_by_name text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  revoked_at timestamptz, submitted_at timestamptz
);
create index lead_links_lead on public.lead_links(lead_id, created_at desc);
create unique index lead_links_one_open on public.lead_links(lead_id, kind) where revoked_at is null and submitted_at is null;

create table public.lead_form_submissions(
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  link_id uuid not null unique references public.lead_links(id) on delete cascade,
  kind text not null check (kind in ('loan', 'approval')),
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index lead_form_submissions_lead on public.lead_form_submissions(lead_id, created_at desc);

alter table public.lead_links enable row level security;
alter table public.lead_form_submissions enable row level security;
-- Whoever may see the lead may see its links and forms. All writing goes through the functions below.
create policy lead_links_select on public.lead_links for select to authenticated using (exists (select 1 from public.leads l where l.id = lead_id));
create policy lead_form_submissions_select on public.lead_form_submissions for select to authenticated using (exists (select 1 from public.leads l where l.id = lead_id));
revoke all on public.lead_links, public.lead_form_submissions from public, anon, authenticated;
grant select (id, account_id, lead_id, kind, created_by, created_by_name, created_at, expires_at, revoked_at, submitted_at) on public.lead_links to authenticated;
grant select on public.lead_form_submissions to authenticated;

/* The lead's account if the caller may work on it, otherwise an error. */
create function public.lead_account_for_caller(p_lead uuid) returns uuid language plpgsql stable security definer set search_path = public as $$
declare acc uuid;
begin
  select account_id into acc from leads where id = p_lead and not disabled and deleted_at is null and (
    is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid()));
  if acc is null then raise exception 'This lead is not available to you' using errcode = '42501'; end if;
  return acc;
end $$;

-- Makes a new link and cancels the open one of the same kind.
create function public.create_lead_link(p_lead uuid, p_kind text) returns json language plpgsql security definer set search_path = public as $$
declare acc uuid := lead_account_for_caller(p_lead); token text; until_at timestamptz;
begin
  if p_kind is null or p_kind not in ('loan', 'approval') then raise exception 'Unknown link type'; end if;
  perform pg_advisory_xact_lock(hashtextextended('lead_link' || p_lead::text || p_kind, 0));
  update lead_links set revoked_at = now() where lead_id = p_lead and kind = p_kind and revoked_at is null and submitted_at is null;
  token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into lead_links(account_id, lead_id, kind, token_hash, created_by, created_by_name)
  values (acc, p_lead, p_kind, encode(sha256(convert_to(token, 'UTF8')), 'hex'), auth.uid(), member_name(auth.uid())) returning expires_at into until_at;
  insert into lead_activity(account_id, lead_id, actor, actor_name, action, details)
  values (acc, p_lead, auth.uid(), member_name(auth.uid()), 'link_generated', jsonb_build_object('kind', p_kind));
  return json_build_object('token', token, 'expires_at', until_at);
end $$;

create function public.revoke_lead_link(p_link uuid) returns void language plpgsql security definer set search_path = public as $$
declare k lead_links;
begin
  select * into k from lead_links where id = p_link for update;
  if k.id is null then raise exception 'This link is not available to you' using errcode = '42501'; end if;
  perform lead_account_for_caller(k.lead_id);
  if k.revoked_at is not null or k.submitted_at is not null then return; end if;
  update lead_links set revoked_at = now() where id = p_link;
  insert into lead_activity(account_id, lead_id, actor, actor_name, action, details)
  values (k.account_id, k.lead_id, auth.uid(), member_name(auth.uid()), 'link_revoked', jsonb_build_object('kind', k.kind));
end $$;

-- What the student sees on opening a link: only the first details we already hold, never the phone or notes.
create function public.open_lead_form(p_kind text, p_token text) returns json language plpgsql stable security definer set search_path = public as $$
declare k lead_links; l leads;
begin
  select * into k from lead_links where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and kind = p_kind;
  if k.id is null or k.revoked_at is not null then return json_build_object('state', 'invalid'); end if;
  if k.submitted_at is not null then return json_build_object('state', 'submitted'); end if;
  if k.expires_at <= now() then return json_build_object('state', 'expired'); end if;
  select * into l from leads where id = k.lead_id and not disabled and deleted_at is null;
  if l.id is null then return json_build_object('state', 'invalid'); end if;
  return json_build_object('state', 'open', 'name', l.name, 'course', l.course, 'university', l.university);
end $$;

-- Saves a form once. Unknown fields are refused, and so is anything that looks like an ID, account or card number.
create function public.submit_lead_form(p_kind text, p_token text, p_data jsonb) returns json language plpgsql security definer set search_path = public as $$
declare
  k lead_links; field record; v text; clean jsonb := '{}';
  fields text[] := array['full_name', 'phone', 'city', 'course', 'university', 'qualification', 'documents', 'contact_time', 'message', 'agreed']
    || case when p_kind = 'loan' then array['loan_amount', 'co_applicant', 'income_type'] else array['study_mode'] end;
begin
  select * into k from lead_links where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and kind = p_kind for update;
  if k.id is null or k.revoked_at is not null or not exists (select 1 from leads where id = k.lead_id and not disabled and deleted_at is null) then
    return json_build_object('state', 'invalid'); end if;
  if k.submitted_at is not null then return json_build_object('state', 'submitted'); end if;
  if k.expires_at <= now() then return json_build_object('state', 'expired'); end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Please fill in the form'; end if;
  for field in select key, value from jsonb_each(p_data) loop
    if not (field.key = any(fields)) then raise exception 'This form does not accept "%"', left(field.key, 40); end if;
    if jsonb_typeof(field.value) <> 'string' then raise exception 'Please check the form and try again'; end if;
    v := btrim(field.value #>> '{}');
    if v = '' then continue; end if;
    if length(v) > (case when field.key in ('message', 'documents') then 500 else 120 end) then raise exception 'One of the answers is too long'; end if;
    if field.key = 'phone' then
      if regexp_replace(v, '\D', '', 'g') !~ '^[0-9]{10,13}$' or v !~ '^[0-9+ ()-]+$' then raise exception 'Enter a valid mobile number'; end if;
    elsif field.key = 'loan_amount' then
      if v !~ '^[0-9]{1,8}$' then raise exception 'Enter the loan amount in rupees, numbers only'; end if;
    elsif regexp_replace(v, '[\s.-]', '', 'g') ~ '[0-9]{9,}' or v ~* '\m[a-z]{5}[0-9]{4}[a-z]\M' then
      raise exception 'Please do not enter Aadhaar, PAN, bank or card numbers here';
    end if;
    clean := clean || jsonb_build_object(field.key, v);
  end loop;
  if clean ->> 'full_name' is null or clean ->> 'phone' is null then raise exception 'Name and mobile number are required'; end if;
  if clean ->> 'agreed' is distinct from 'yes' then raise exception 'Please tick the box to confirm'; end if;
  insert into lead_form_submissions(account_id, lead_id, link_id, kind, data) values (k.account_id, k.lead_id, k.id, k.kind, clean);
  update lead_links set submitted_at = now() where id = k.id;
  insert into lead_activity(account_id, lead_id, actor_name, action, details) values (k.account_id, k.lead_id, 'Student form', 'form_submitted', jsonb_build_object('kind', k.kind));
  return json_build_object('state', 'saved');
end $$;

-- ---- Attendance and time in the app --------------------------------------
create table public.attendance(
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid not null, member_name text not null,
  day date not null,
  sign_in_at timestamptz not null default now(), sign_out_at timestamptz,
  unique (user_id, day)
);
create index attendance_account_day on public.attendance(account_id, day desc);
create table public.staff_usage(
  account_id uuid not null references public.accounts(id) on delete cascade,
  user_id uuid not null, member_name text not null,
  day date not null,
  first_seen_at timestamptz not null default now(), last_active_at timestamptz not null default now(),
  active_seconds double precision not null default 0,
  primary key (user_id, day)
);
create index staff_usage_account_day on public.staff_usage(account_id, day desc);
alter table public.attendance enable row level security;
alter table public.staff_usage enable row level security;
create policy attendance_select on public.attendance for select to authenticated using (is_account_member(account_id, 'admin') or (user_id = auth.uid() and is_account_member(account_id)));
create policy staff_usage_select on public.staff_usage for select to authenticated using (is_account_member(account_id, 'admin') or (user_id = auth.uid() and is_account_member(account_id)));
revoke all on public.attendance, public.staff_usage from public, anon, authenticated;
grant select on public.attendance, public.staff_usage to authenticated;

-- One sign in and one sign out per India day. The time is the server's and cannot be changed later.
create function public.mark_attendance(p_kind text) returns json language plpgsql security definer set search_path = public as $$
declare p profiles; today date := (now() at time zone 'Asia/Kolkata')::date; r attendance;
begin
  select * into p from profiles where user_id = auth.uid();
  if p.account_id is null then raise exception 'Unauthorized' using errcode = '42501'; end if;
  if is_account_member(p.account_id, 'admin') then raise exception 'Attendance is marked by staff only'; end if;
  if p_kind = 'in' then
    insert into attendance(account_id, user_id, member_name, day) values (p.account_id, p.user_id, coalesce(member_name(p.user_id), 'Staff'), today)
    on conflict (user_id, day) do nothing returning * into r;
    if r.id is null then raise exception 'You have already signed in today'; end if;
  elsif p_kind = 'out' then
    update attendance set sign_out_at = now() where user_id = p.user_id and day = today and sign_out_at is null returning * into r;
    if r.id is null then
      if exists (select 1 from attendance where user_id = p.user_id and day = today) then raise exception 'You have already signed out today'; end if;
      raise exception 'Sign in first';
    end if;
  else raise exception 'Unknown attendance mark'; end if;
  return row_to_json(r);
end $$;

-- Same presence update as before, and it now also adds up active time. Beats closer than 90 seconds count
-- the time between them, so several open tabs still count once and closed or idle time is not counted.
create or replace function public.touch_presence(p_status text default 'online') returns void language plpgsql security definer set search_path = public as $$
declare v_account_id uuid;
begin
  if auth.uid() is null then raise exception 'Unauthorized' using errcode = '42501'; end if;
  if p_status not in ('online', 'away') then raise exception 'Invalid presence status: %', p_status using errcode = '22023'; end if;
  select account_id into v_account_id from profiles where user_id = auth.uid();
  if v_account_id is null then raise exception 'No account for caller' using errcode = '22023'; end if;
  insert into member_presence (user_id, account_id, status, last_seen_at) values (auth.uid(), v_account_id, p_status, now())
  on conflict (user_id) do update set status = excluded.status, last_seen_at = now(), account_id = excluded.account_id;
  if p_status = 'online' then
    insert into staff_usage as u (account_id, user_id, member_name, day)
    values (v_account_id, auth.uid(), coalesce(member_name(auth.uid()), 'Staff'), (now() at time zone 'Asia/Kolkata')::date)
    on conflict (user_id, day) do update set
      active_seconds = u.active_seconds + case when now() - u.last_active_at <= interval '90 seconds' then greatest(0, extract(epoch from now() - u.last_active_at)) else 0 end,
      last_active_at = greatest(u.last_active_at, now()), member_name = excluded.member_name, account_id = excluded.account_id;
  end if;
end $$;

revoke execute on function public.lead_account_for_caller(uuid) from public, anon, authenticated;
revoke execute on function public.create_lead_link(uuid, text), public.revoke_lead_link(uuid), public.mark_attendance(text), public.touch_presence(text) from public, anon;
grant execute on function public.create_lead_link(uuid, text), public.revoke_lead_link(uuid), public.mark_attendance(text), public.touch_presence(text) to authenticated;
revoke execute on function public.open_lead_form(text, text), public.submit_lead_form(text, text, jsonb) from public;
grant execute on function public.open_lead_form(text, text), public.submit_lead_form(text, text, jsonb) to anon, authenticated;

-- Joining a team deletes the person's old, empty account. These new tables count as data that stops it.
-- staff_usage does not: opening the CRM once before accepting an invitation must not block joining.
CREATE OR REPLACE FUNCTION public.redeem_invitation(
  p_token_hash TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id UUID := auth.uid();
  v_inv account_invitations%ROWTYPE;
  v_old_account_id UUID;
  v_old_account_owner UUID;
  v_has_other_members BOOLEAN;
  v_has_data BOOLEAN;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM account_invitations
  WHERE token_hash = p_token_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE = '22023';
  END IF;
  IF v_inv.accepted_at IS NOT NULL THEN
    RAISE EXCEPTION 'Invitation has already been redeemed'
      USING ERRCODE = '22023';
  END IF;
  IF v_inv.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Invitation has expired' USING ERRCODE = '22023';
  END IF;

  SELECT p.account_id, a.owner_user_id
  INTO v_old_account_id, v_old_account_owner
  FROM profiles p
  JOIN accounts a ON a.id = p.account_id
  WHERE p.user_id = v_caller_id
  FOR UPDATE OF p, a;

  IF v_old_account_id IS NULL THEN
    RAISE EXCEPTION 'Caller has no profile' USING ERRCODE = '42501';
  END IF;

  IF v_old_account_id = v_inv.account_id THEN
    RAISE EXCEPTION 'You are already a member of this account'
      USING ERRCODE = '23505';
  END IF;

  IF v_old_account_owner <> v_caller_id THEN
    RAISE EXCEPTION 'You are already in a shared account; sign up with a different email to join this one'
      USING ERRCODE = '23505';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE account_id = v_old_account_id
      AND user_id <> v_caller_id
  ) INTO v_has_other_members;

  IF v_has_other_members THEN
    RAISE EXCEPTION 'Your account has other members; remove them or transfer ownership before joining another account'
      USING ERRCODE = '23505';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM contacts WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM leads WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM lead_activity WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM lead_links WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM lead_form_submissions WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM attendance WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM conversations WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM broadcasts WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automations WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automation_logs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM automation_pending_executions WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM flows WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM flow_runs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM pipelines WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM deals WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM message_templates WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM tags WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM custom_fields WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM contact_notes WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM whatsapp_config WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM api_keys WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM webhook_endpoints WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM quick_replies WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM notifications WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_configs WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_knowledge_documents WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_knowledge_chunks WHERE account_id = v_old_account_id
    UNION ALL SELECT 1 FROM ai_usage_log WHERE account_id = v_old_account_id
    LIMIT 1
  ) INTO v_has_data;

  IF v_has_data THEN
    RAISE EXCEPTION 'Your account already contains data; sign up with a different email to join this one'
      USING ERRCODE = '23505';
  END IF;

  UPDATE profiles
  SET account_id = v_inv.account_id,
      account_role = v_inv.role
  WHERE user_id = v_caller_id;

  UPDATE account_invitations
  SET accepted_at = NOW(),
      accepted_by_user_id = v_caller_id
  WHERE id = v_inv.id;

  DELETE FROM accounts WHERE id = v_old_account_id;

  RETURN v_inv.account_id;
END;
$$;
