-- iMoney: удаление кошелька вместе с его записями, одной транзакцией.
-- Выполнить целиком в Supabase → SQL Editor. Повторный запуск безопасен.
-- security invoker: RLS продолжает действовать, права только у участников.
create or replace function public.delete_wallet_with_records(p_wallet uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.transactions where wallet_id = p_wallet;
  delete from public.wallets where id = p_wallet;
$$;

revoke execute on function public.delete_wallet_with_records(uuid) from public, anon;
grant execute on function public.delete_wallet_with_records(uuid) to authenticated;
