-- How long someone was away from the CRM after pressing Call. A web page cannot read the phone's call log,
-- so this is not the talk time: it includes ringing. Only the caller's own latest call, once. Safe to run again.
create or replace function public.log_call_return(p_lead uuid, p_seconds int) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_seconds is null or p_seconds < 1 or p_seconds > 7200 then return; end if;
  update lead_activity set details = coalesce(details, '{}'::jsonb) || jsonb_build_object('seconds', p_seconds)
  where id = (select id from lead_activity where lead_id = p_lead and actor = auth.uid() and action = 'call_opened'
      and created_at > now() - interval '3 hours' order by created_at desc limit 1)
    and not coalesce(details, '{}'::jsonb) ? 'seconds';
end $$;
revoke execute on function public.log_call_return(uuid, int) from public, anon;
grant execute on function public.log_call_return(uuid, int) to authenticated;
