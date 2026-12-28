-- Follow-ups are unlimited: any number of leads can be set for the same person and day.
-- Takes the "five a day" block out of leads_rules. Safe to run again.
do $do$
declare
  def text := pg_get_functiondef('public.leads_rules()'::regprocedure);
  at int := position('  -- At most five open follow-ups' in def);
begin
  if at = 0 then return; end if;
  execute left(def, at - 1) || '  return new;
end $function$';
end $do$;
revoke execute on function public.leads_rules() from public, anon, authenticated;
