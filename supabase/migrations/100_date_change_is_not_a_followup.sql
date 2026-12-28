-- Setting a follow-up date is not a follow-up: only a call, WhatsApp, note, status or stage change is.
-- The Urgent and Overdue marks depend on it. Safe to run again.
do $do$
declare
  def text := pg_get_functiondef('public.leads_rules()'::regprocedure);
  mark constant text := '
      or (new.next_followup is distinct from old.next_followup and new.next_followup is not null) then new.last_followup_at := now(); end if;';
begin
  if position(mark in def) = 0 then
    if def like '%or new.note is distinct from old.note then new.last_followup_at := now(); end if;%' then return; end if;
    raise exception 'leads_rules is not the expected version';
  end if;
  execute replace(def, mark, ' then new.last_followup_at := now(); end if;');
end $do$;
revoke execute on function public.leads_rules() from public, anon, authenticated;
