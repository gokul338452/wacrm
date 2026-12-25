-- Converted stage, who took the admission, five follow-ups a day per person,
-- and a history that says who did what.
alter table public.leads drop constraint if exists leads_stage_check;
alter table public.leads add constraint leads_stage_check check (stage is null or stage in (
  'call_back','details_sent','fee_discussion','loan_needed','documents_pending','ready_to_join','processing','converted',
  'deciding','comparing','waiting_result','join_later','no_answer','busy','switched_off','message_sent','wrong_number'));

-- The name is kept next to the id so it still reads correctly after a member leaves.
alter table public.leads
  add column admission_by uuid,
  add column admission_by_name text,
  add column admission_at timestamptz,
  -- One-shot request: an admin sends true to go over the daily limit. Never stored as true.
  add column followup_override boolean not null default false;
alter table public.lead_activity add column actor_name text;

create function public.member_name(p_user uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(btrim(full_name), ''), email) from profiles where user_id = p_user limit 1
$$;

create or replace function public.leads_rules() returns trigger language plpgsql security definer set search_path = public as $$
declare
  allowed text[]; d text; day date; n int;
  adm boolean := auth.uid() is null or is_account_member(new.account_id, 'admin');
  override boolean := coalesce(new.followup_override, false);
  open_status constant text[] := array['interested','follow_up','not_picked_up'];
begin
  if coalesce(current_setting('app.lead_import', true), '') = '1' then return new; end if;
  new.followup_override := false;
  new.updated_at := now();
  new.phone2 := nullif(btrim(new.phone2), '');
  if new.phone2 is not null and (tg_op = 'INSERT' or new.phone2 is distinct from old.phone2) then
    d := regexp_replace(new.phone2, '\D', '', 'g');
    if length(d) < 7 or length(d) > 15 then raise exception 'Please enter a valid second phone number'; end if;
  end if;
  if tg_op = 'UPDATE' then
    if new.account_id is distinct from old.account_id then raise exception 'A lead cannot be moved to another account'; end if;
    if not adm then
      if new.assigned_to is distinct from old.assigned_to then raise exception 'Only an admin can reassign leads'; end if;
      if new.phone is distinct from old.phone then raise exception 'The first phone number can be changed by an admin only. You can add or edit a second number.'; end if;
      if new.disabled is distinct from old.disabled then raise exception 'Only an admin can disable a lead'; end if;
      if new.deleted_at is distinct from old.deleted_at then raise exception 'Only an admin can move a lead to Trash'; end if;
      if new.created_at is distinct from old.created_at or new.created_by is distinct from old.created_by or new.source_id is distinct from old.source_id or new.old_assignee is distinct from old.old_assignee then
        raise exception 'Only an admin can change the enquiry date, source or owner details'; end if;
    end if;
    if new.assigned_to is distinct from old.assigned_to then new.assigned_at := case when new.assigned_to is null then null else now() end; end if;
    if new.status is distinct from old.status or new.stage is distinct from old.stage or new.note is distinct from old.note
      or (new.next_followup is distinct from old.next_followup and new.next_followup is not null) then new.last_followup_at := now(); end if;
    if new.deleted_at is distinct from old.deleted_at then new.deleted_by := case when new.deleted_at is null then null else auth.uid() end; end if;
  elsif new.assigned_to is not null then new.assigned_at := now(); end if;
  if new.assigned_to is not null and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to)
    and not exists (select 1 from profiles p where p.user_id = new.assigned_to and p.account_id = new.account_id) then
    raise exception 'That staff member is not in this team'; end if;

  -- Converted and Admission Done always go together.
  if new.stage = 'converted' and (tg_op = 'INSERT' or new.stage is distinct from old.stage) then new.status := 'admission_done'; end if;
  allowed := case new.status::text
    when 'interested' then array['call_back','details_sent','fee_discussion','loan_needed','documents_pending','ready_to_join','processing']
    when 'follow_up' then array['call_back','details_sent','deciding','comparing','waiting_result','join_later']
    when 'not_picked_up' then array['no_answer','busy','switched_off','message_sent','wrong_number']
    when 'admission_done' then array['converted']
    else array[]::text[] end;
  if new.stage is not null and not (new.stage = any(allowed)) then new.stage := null; end if;
  if new.status = 'admission_done' and (tg_op = 'INSERT' or new.status is distinct from old.status or new.stage is distinct from old.stage) then new.stage := 'converted'; end if;
  if tg_op = 'INSERT' and new.stage is null and new.status = 'follow_up' then new.stage := 'call_back'; end if;
  if new.status <> 'not_interested' then new.lost_reason_id := null; end if;

  -- Who took the admission: the person converting the lead, unless someone is named.
  if new.status <> 'admission_done' then
    new.admission_by := null; new.admission_by_name := null; new.admission_at := null;
  else
    if tg_op = 'INSERT' or old.status <> 'admission_done' then
      new.admission_by := coalesce(new.admission_by, auth.uid());
      new.admission_at := now();
    else
      new.admission_at := old.admission_at;
    end if;
    if tg_op = 'UPDATE' and new.admission_by is not distinct from old.admission_by then
      new.admission_by_name := old.admission_by_name;
    elsif new.admission_by is null then
      new.admission_by_name := null;
    else
      if not exists (select 1 from profiles p where p.user_id = new.admission_by and p.account_id = new.account_id) then
        raise exception 'That staff member is not in this team'; end if;
      new.admission_by_name := member_name(new.admission_by);
    end if;
  end if;

  -- At most five open follow-ups per person per day (India time). Unassigned leads share one list.
  if new.next_followup is not null and new.status::text = any(open_status) and not new.disabled and new.deleted_at is null then
    day := (new.next_followup at time zone 'Asia/Kolkata')::date;
    if day >= (now() at time zone 'Asia/Kolkata')::date and (
      tg_op = 'INSERT' or old.next_followup is null or (old.next_followup at time zone 'Asia/Kolkata')::date <> day
      or new.assigned_to is distinct from old.assigned_to
      or not (old.status::text = any(open_status)) or old.disabled or old.deleted_at is not null
    ) then
      perform pg_advisory_xact_lock(hashtextextended(new.account_id::text || coalesce(new.assigned_to::text, '') || day::text, 0));
      select count(*) into n from leads l
        where l.account_id = new.account_id and l.id <> new.id and l.assigned_to is not distinct from new.assigned_to
          and l.status::text = any(open_status) and not l.disabled and l.deleted_at is null
          and l.next_followup >= (day::timestamp at time zone 'Asia/Kolkata')
          and l.next_followup < ((day + 1)::timestamp at time zone 'Asia/Kolkata');
      if n >= 5 then
        if not (override and adm) then
          raise exception 'Already % follow-ups on % for %. The limit is 5 a day.', n, to_char(day, 'FMDD Mon YYYY'),
            coalesce(member_name(new.assigned_to), 'unassigned leads') using hint = 'FOLLOWUP_LIMIT';
        end if;
        if tg_op = 'UPDATE' then
          insert into lead_activity(account_id, lead_id, actor, actor_name, action, details)
          values (new.account_id, new.id, auth.uid(), member_name(auth.uid()), 'followup_limit_override', jsonb_build_object('to', new.next_followup, 'count', n + 1));
        end if;
      end if;
    end if;
  end if;
  return new;
end $$;

create or replace function public.leads_log() returns trigger language plpgsql security definer set search_path = public as $$
declare who text;
begin
  if coalesce(current_setting('app.lead_import', true), '') = '1' then return null; end if;
  who := member_name(auth.uid());
  if tg_op = 'INSERT' then
    insert into lead_activity(account_id, lead_id, actor, actor_name, action) values (new.account_id, new.id, auth.uid(), who, 'lead_created');
    return null;
  end if;
  insert into lead_activity(account_id, lead_id, actor, actor_name, action, details)
  select new.account_id, new.id, auth.uid(), who, v.action, jsonb_strip_nulls(v.details)
  from (values
    (new.status is distinct from old.status, 'status_changed', jsonb_build_object('from', old.status, 'to', new.status)),
    (new.stage is distinct from old.stage and new.stage is not null, 'stage_changed', jsonb_build_object('from', old.stage, 'to', new.stage)),
    (new.admission_by is distinct from old.admission_by and new.admission_by is not null, 'admission_recorded', jsonb_build_object('to', new.admission_by_name)),
    (new.note is distinct from old.note, 'note_updated', jsonb_build_object('text', left(new.note, 500))),
    (new.next_followup is distinct from old.next_followup, case when new.next_followup is null then 'followup_cleared' else 'followup_set' end, jsonb_build_object('to', new.next_followup)),
    (new.assigned_to is distinct from old.assigned_to, case when new.assigned_to is null then 'lead_unassigned' else 'lead_assigned' end, jsonb_build_object('to', member_name(new.assigned_to))),
    (new.disabled is distinct from old.disabled, case when new.disabled then 'lead_disabled' else 'lead_enabled' end, '{}'::jsonb),
    (new.deleted_at is distinct from old.deleted_at, case when new.deleted_at is null then 'lead_restored' else 'lead_moved_to_trash' end, '{}'::jsonb),
    ((new.name, new.phone, new.phone2, new.email, new.course, new.university, new.location, new.wants_loan, new.source_id, new.lost_reason_id)
      is distinct from (old.name, old.phone, old.phone2, old.email, old.course, old.university, old.location, old.wants_loan, old.source_id, old.lost_reason_id), 'details_updated', '{}'::jsonb)
  ) as v(happened, action, details)
  where v.happened;
  return null;
end $$;

-- Tapping Call or WhatsApp on a lead counts as a follow-up. It records the tap, not the outcome.
create function public.log_lead_contact(p_lead uuid, p_kind text) returns void language plpgsql security definer set search_path = public as $$
declare acc uuid;
begin
  if p_kind not in ('call', 'whatsapp') then raise exception 'Unknown contact kind'; end if;
  select account_id into acc from leads where id = p_lead and (
    is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid() and not disabled and deleted_at is null));
  if acc is null then raise exception 'This lead is not available to you' using errcode = '42501'; end if;
  if exists (select 1 from lead_activity where lead_id = p_lead and actor = auth.uid() and action = p_kind || '_opened' and created_at > now() - interval '1 minute') then return; end if;
  insert into lead_activity(account_id, lead_id, actor, actor_name, action) values (acc, p_lead, auth.uid(), member_name(auth.uid()), p_kind || '_opened');
  update leads set last_followup_at = now() where id = p_lead;
end $$;

-- Leads whose status or stage changed. Runs as the caller, so staff count only their own leads.
create function public.lead_change_counts() returns json language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'total', count(distinct a.lead_id),
    'today', count(distinct a.lead_id) filter (where (a.created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date))
  from lead_activity a join leads l on l.id = a.lead_id
  where l.deleted_at is null and a.action in ('status_changed', 'stage_changed')
$$;

revoke execute on function public.member_name(uuid), public.leads_rules(), public.leads_log() from public, anon, authenticated;
revoke execute on function public.log_lead_contact(uuid, text), public.lead_change_counts() from public, anon;
grant execute on function public.log_lead_contact(uuid, text), public.lead_change_counts() to authenticated;
