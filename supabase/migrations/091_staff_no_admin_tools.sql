-- Automations, flows and broadcasts are admin tools. Restrictive policies sit
-- on top of the existing ones, so staff can neither read nor change them even
-- outside the app's own screens. The engines use the service role and are
-- not affected.
do $$
declare t text;
begin
  foreach t in array array['automations', 'flows', 'broadcasts'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin_only', t);
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated
         using (is_account_member(account_id, ''admin''::account_role_enum))
         with check (is_account_member(account_id, ''admin''::account_role_enum))',
      t || '_admin_only', t);
  end loop;
end $$;
