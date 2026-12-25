-- Leads, follow-ups and lead history. Staff see only leads assigned to them;
-- WhatsApp tables are for admins.
create type public.lead_status as enum ('interested','follow_up','not_picked_up','admission_done','not_interested');

create table public.lead_sources (id uuid primary key default gen_random_uuid(), name text not null unique);
create table public.lost_reasons (id uuid primary key default gen_random_uuid(), name text not null unique);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  name text, phone text not null,
  phone_key text generated always as (right(regexp_replace(phone, '\D', '', 'g'), 10)) stored,
  phone2 text, email text, course text, university text, location text,
  source_id uuid references public.lead_sources(id),
  status public.lead_status not null default 'follow_up',
  stage text check (stage is null or stage in ('call_back','details_sent','fee_discussion','loan_needed','documents_pending','ready_to_join','processing','deciding','comparing','waiting_result','join_later','no_answer','busy','switched_off','message_sent','wrong_number')),
  lost_reason_id uuid references public.lost_reasons(id),
  assigned_to uuid references auth.users(id) on delete set null,
  old_assignee text,
  assigned_at timestamptz,
  next_followup timestamptz, last_followup_at timestamptz,
  note text, wants_loan boolean not null default false,
  disabled boolean not null default false,
  deleted_at timestamptz, deleted_by uuid,
  docs_status text, docs_level text, docs_uploaded_at timestamptz,
  docs_folder_url text check (docs_folder_url is null or docs_folder_url ~* '^https://[^\s"''<>]+$'),
  created_by uuid, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint leads_phone_len check (length(regexp_replace(phone, '\D', '', 'g')) between 7 and 15),
  constraint leads_phone_unique unique (account_id, phone_key)
);
create index idx_leads_followup on public.leads (account_id, next_followup);
create index idx_leads_assigned on public.leads (assigned_to);

create table public.lead_activity (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  actor uuid, action text not null, details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index idx_lead_activity_lead on public.lead_activity (lead_id, created_at desc);
create index idx_lead_activity_account on public.lead_activity (account_id, created_at desc);

alter table public.lead_sources enable row level security;
alter table public.lost_reasons enable row level security;
alter table public.leads enable row level security;
alter table public.lead_activity enable row level security;
create policy lead_sources_read on public.lead_sources for select to authenticated using (true);
create policy lost_reasons_read on public.lost_reasons for select to authenticated using (true);

create policy leads_select on public.leads for select to authenticated using (
  is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid() and not disabled and deleted_at is null));
create policy leads_insert on public.leads for insert to authenticated with check (
  is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid() and created_by = auth.uid() and not disabled and deleted_at is null));
create policy leads_update on public.leads for update to authenticated using (
  is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid() and not disabled and deleted_at is null))
  with check (is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and assigned_to = auth.uid() and not disabled and deleted_at is null));
create policy leads_delete on public.leads for delete to authenticated using (is_account_member(account_id, 'admin') and deleted_at is not null);
create policy lead_activity_select on public.lead_activity for select to authenticated using (
  exists (select 1 from public.leads l where l.id = lead_id));
revoke insert, update, delete on public.lead_activity, public.lead_sources, public.lost_reasons from anon, authenticated;
revoke all on public.leads, public.lead_activity, public.lead_sources, public.lost_reasons from anon;

create function public.leads_rules() returns trigger language plpgsql security definer set search_path = public as $$
declare allowed text[]; d text; adm boolean := auth.uid() is null or is_account_member(new.account_id, 'admin');
begin
  if coalesce(current_setting('app.lead_import', true), '') = '1' then return new; end if;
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
    if new.status is distinct from old.status or new.note is distinct from old.note
      or (new.next_followup is distinct from old.next_followup and new.next_followup is not null) then new.last_followup_at := now(); end if;
    if new.deleted_at is distinct from old.deleted_at then new.deleted_by := case when new.deleted_at is null then null else auth.uid() end; end if;
  elsif new.assigned_to is not null then new.assigned_at := now(); end if;
  if new.assigned_to is not null and (tg_op = 'INSERT' or new.assigned_to is distinct from old.assigned_to)
    and not exists (select 1 from profiles p where p.user_id = new.assigned_to and p.account_id = new.account_id) then
    raise exception 'That staff member is not in this team'; end if;
  allowed := case new.status::text
    when 'interested' then array['call_back','details_sent','fee_discussion','loan_needed','documents_pending','ready_to_join','processing']
    when 'follow_up' then array['call_back','details_sent','deciding','comparing','waiting_result','join_later']
    when 'not_picked_up' then array['no_answer','busy','switched_off','message_sent','wrong_number']
    else array[]::text[] end;
  if new.stage is not null and not (new.stage = any(allowed)) then new.stage := null; end if;
  if tg_op = 'INSERT' and new.stage is null and new.status = 'follow_up' then new.stage := 'call_back'; end if;
  if new.status <> 'not_interested' then new.lost_reason_id := null; end if;
  return new;
end $$;
create trigger leads_rules_trg before insert or update on public.leads for each row execute function public.leads_rules();

create function public.leads_log() returns trigger language plpgsql security definer set search_path = public as $$
declare f text[] := '{}';
begin
  if coalesce(current_setting('app.lead_import', true), '') = '1' then return null; end if;
  if tg_op = 'INSERT' then
    insert into lead_activity(account_id, lead_id, actor, action) values (new.account_id, new.id, auth.uid(), 'lead_created'); return null; end if;
  if new.status is distinct from old.status then insert into lead_activity(account_id, lead_id, actor, action, details) values (new.account_id, new.id, auth.uid(), 'status_changed', jsonb_build_object('from', old.status, 'to', new.status)); end if;
  if new.stage is distinct from old.stage and new.stage is not null then insert into lead_activity(account_id, lead_id, actor, action, details) values (new.account_id, new.id, auth.uid(), 'stage_changed', jsonb_build_object('to', new.stage)); end if;
  if new.note is distinct from old.note then insert into lead_activity(account_id, lead_id, actor, action) values (new.account_id, new.id, auth.uid(), 'note_updated'); end if;
  if new.next_followup is distinct from old.next_followup then insert into lead_activity(account_id, lead_id, actor, action, details) values (new.account_id, new.id, auth.uid(), case when new.next_followup is null then 'followup_cleared' else 'followup_set' end, jsonb_build_object('to', new.next_followup)); end if;
  if new.assigned_to is distinct from old.assigned_to then insert into lead_activity(account_id, lead_id, actor, action) values (new.account_id, new.id, auth.uid(), case when new.assigned_to is null then 'lead_unassigned' else 'lead_assigned' end); end if;
  if new.disabled is distinct from old.disabled then insert into lead_activity(account_id, lead_id, actor, action) values (new.account_id, new.id, auth.uid(), case when new.disabled then 'lead_disabled' else 'lead_enabled' end); end if;
  if new.deleted_at is distinct from old.deleted_at then insert into lead_activity(account_id, lead_id, actor, action) values (new.account_id, new.id, auth.uid(), case when new.deleted_at is null then 'lead_restored' else 'lead_moved_to_trash' end); end if;
  if (new.name, new.phone, new.phone2, new.email, new.course, new.university, new.location, new.wants_loan) is distinct from (old.name, old.phone, old.phone2, old.email, old.course, old.university, old.location, old.wants_loan) then
    insert into lead_activity(account_id, lead_id, actor, action) values (new.account_id, new.id, auth.uid(), 'details_updated'); end if;
  return null;
end $$;
create trigger leads_log_trg after insert or update on public.leads for each row execute function public.leads_log();
revoke execute on function public.leads_rules(), public.leads_log() from public, anon, authenticated;
alter publication supabase_realtime add table public.leads;

do $$ declare t text; begin
  foreach t in array array['conversations','contacts','whatsapp_config','message_templates','deals','pipelines','quick_replies'] loop
    if exists (select 1 from information_schema.columns where table_schema='public' and table_name=t and column_name='account_id') then
      execute format('create policy %I on public.%I as restrictive for all to authenticated using (is_account_member(account_id, ''admin''::account_role_enum)) with check (is_account_member(account_id, ''admin''::account_role_enum))', t||'_admin_only', t);
    end if;
  end loop;
end $$;
