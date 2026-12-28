-- When someone last worked on a lead: a call, WhatsApp, note, status, stage or follow-up date change.
-- A new lead leaves "New leads" as soon as this is set. Safe to run again.
alter table public.leads add column if not exists handled_at timestamptz;

do $do$
declare
  def text := pg_get_functiondef('public.leads_rules()'::regprocedure);
  mark constant text := '    if new.deleted_at is distinct from old.deleted_at then new.deleted_by :=';
begin
  if def like '%new.handled_at := now()%' then return; end if;
  if position(mark in def) = 0 then raise exception 'leads_rules is not the expected version'; end if;
  execute replace(def, mark, '    if auth.uid() is not null and (new.status is distinct from old.status or new.stage is distinct from old.stage or new.note is distinct from old.note
      or new.next_followup is distinct from old.next_followup or new.last_followup_at is distinct from old.last_followup_at) then new.handled_at := now(); end if;
' || mark);
end $do$;
revoke execute on function public.leads_rules() from public, anon, authenticated;
