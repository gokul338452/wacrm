-- Staff share every lead that is not converted: they see it, follow it up and edit it.
-- A converted lead (Admission Done) is shown only to the staff member it is assigned to. Admins see all.
-- Assigning, disabling, restoring and the first phone number stay with admins (leads_rules). Safe to run again.
do $do$
declare
  def text := pg_get_functiondef('public.leads_rules()'::regprocedure);
  mark constant text := '  if new.status <> ''not_interested'' then new.lost_reason_id := null; end if;';
begin
  if def like '%belongs to the staff member who converted it%' then return; end if;
  if position(mark in def) = 0 then raise exception 'leads_rules is not the expected version'; end if;
  execute replace(def, mark, '  -- A converted lead belongs to the staff member who converted it; other staff no longer see it.
  if tg_op = ''UPDATE'' and not adm and new.status = ''admission_done'' and old.status <> ''admission_done'' and new.assigned_to is distinct from auth.uid() then
    new.assigned_to := auth.uid(); new.assigned_at := now();
  end if;
' || mark);
end $do$;
revoke execute on function public.leads_rules() from public, anon, authenticated;

drop policy if exists leads_select on public.leads;
create policy leads_select on public.leads for select to authenticated using (
  is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and (status <> 'admission_done' or assigned_to = auth.uid()) and not disabled and deleted_at is null));
drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads for update to authenticated using (
  is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and (status <> 'admission_done' or assigned_to = auth.uid()) and not disabled and deleted_at is null))
  with check (is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and (status <> 'admission_done' or assigned_to = auth.uid()) and not disabled and deleted_at is null));

create or replace function public.log_lead_contact(p_lead uuid, p_kind text) returns void language plpgsql security definer set search_path = public as $$
declare acc uuid;
begin
  if p_kind not in ('call', 'whatsapp') then raise exception 'Unknown contact kind'; end if;
  select account_id into acc from leads where id = p_lead and (
    is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and (status <> 'admission_done' or assigned_to = auth.uid()) and not disabled and deleted_at is null));
  if acc is null then raise exception 'This lead is not available to you' using errcode = '42501'; end if;
  if exists (select 1 from lead_activity where lead_id = p_lead and actor = auth.uid() and action = p_kind || '_opened' and created_at > now() - interval '1 minute') then return; end if;
  insert into lead_activity(account_id, lead_id, actor, actor_name, action) values (acc, p_lead, auth.uid(), member_name(auth.uid()), p_kind || '_opened');
  update leads set last_followup_at = now() where id = p_lead;
end $$;

create or replace function public.lead_account_for_caller(p_lead uuid) returns uuid language plpgsql stable security definer set search_path = public as $$
declare acc uuid;
begin
  select account_id into acc from leads where id = p_lead and not disabled and deleted_at is null and (
    is_account_member(account_id, 'admin') or (is_account_member(account_id, 'agent') and (status <> 'admission_done' or assigned_to = auth.uid())));
  if acc is null then raise exception 'This lead is not available to you' using errcode = '42501'; end if;
  return acc;
end $$;
