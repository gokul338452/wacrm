-- Lead permissions. Staff (agent) add leads for themselves and may trash only leads they added.
-- Owner and admins do everything; only they restore or permanently delete. Any other role gets nothing.
-- Leads with no created_by are older leads or public enquiries, so only an admin can trash them.
-- Safe to run again. No existing lead row is changed.
alter table public.leads add column if not exists created_by uuid;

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
  if tg_op = 'INSERT' and auth.uid() is not null then
    -- The creator is always the signed-in person, whatever the request says. It decides who may trash the lead.
    new.created_by := auth.uid();
    if not adm then
      new.assigned_to := coalesce(new.assigned_to, auth.uid());
      if new.assigned_to <> auth.uid() then raise exception 'You can add leads only for yourself' using errcode = '42501'; end if;
    end if;
  end if;
  if tg_op = 'UPDATE' then
    if new.account_id is distinct from old.account_id then raise exception 'A lead cannot be moved to another account'; end if;
    if not adm then
      if new.assigned_to is distinct from old.assigned_to then raise exception 'Only an admin can reassign leads'; end if;
      if new.phone is distinct from old.phone then raise exception 'The first phone number can be changed by an admin only. You can add or edit a second number.'; end if;
      if new.disabled is distinct from old.disabled then raise exception 'Only an admin can disable a lead'; end if;
      if new.deleted_at is distinct from old.deleted_at then
        if old.deleted_at is not null then raise exception 'Only an admin can restore a lead' using errcode = '42501'; end if;
        if old.created_by is distinct from auth.uid() or not is_account_member(old.account_id, 'agent') then
          raise exception 'You can move only leads you added to Trash' using errcode = '42501'; end if;
        new.deleted_at := now();
      end if;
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

-- Staff cannot see trashed leads, so a plain update cannot trash one. This is their only way to do it.
create or replace function public.trash_lead(p_lead uuid) returns void language plpgsql security definer set search_path = public as $$
declare l leads;
begin
  select * into l from leads where id = p_lead for update;
  if l.id is null or not coalesce(is_account_member(l.account_id, 'admin') or (
    is_account_member(l.account_id, 'agent') and l.created_by = auth.uid() and l.assigned_to = auth.uid() and not l.disabled and l.deleted_at is null), false) then
    raise exception 'You can move only leads you added to Trash' using errcode = '42501';
  end if;
  if l.deleted_at is null then update leads set deleted_at = now() where id = p_lead; end if;
end $$;
revoke execute on function public.trash_lead(uuid) from public, anon;
grant execute on function public.trash_lead(uuid) to authenticated;
revoke execute on function public.leads_rules() from public, anon, authenticated;

drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads for insert to authenticated with check (
  is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid() and created_by = auth.uid() and not disabled and deleted_at is null));
drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads for update to authenticated using (
  is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid() and not disabled and deleted_at is null))
  with check (is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid() and not disabled and deleted_at is null));
-- Permanent delete: owner and admins only, and only from Trash.
drop policy if exists leads_delete on public.leads;
create policy leads_delete on public.leads for delete to authenticated using (is_account_member(account_id, 'admin') and deleted_at is not null);
-- Row security does not cover truncate.
revoke truncate on public.leads from anon, authenticated;

-- The WhatsApp dashboard figures are read past row security, so the function itself must turn staff away.
do $$
declare
  def text := pg_get_functiondef('public.dashboard_overview(integer,text)'::regprocedure);
  mark constant text := 'IF p_days IS NULL OR p_days NOT IN';
begin
  if def like '%dashboard_overview is for admins%' then return; end if;
  if position(mark in def) = 0 then raise exception 'dashboard_overview is not the expected version'; end if;
  execute replace(def, mark, 'IF NOT is_account_member(v_account, ''admin'') THEN
    RAISE EXCEPTION ''dashboard_overview is for admins'' USING ERRCODE = ''42501'';
  END IF;

  ' || mark);
end $$;
