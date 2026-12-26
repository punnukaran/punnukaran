-- This function is invoked only by trusted AFTER triggers on public.items and public.categories.
-- Keep its SECURITY DEFINER privileges for the trigger's Vault/pg_net work, but do not
-- expose it as a callable PostgREST RPC to anon or authenticated clients.
REVOKE ALL ON FUNCTION public.dispatch_directory_data_push() FROM PUBLIC, anon, authenticated;
