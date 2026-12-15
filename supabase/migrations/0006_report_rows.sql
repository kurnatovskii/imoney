-- iMoney, шаг 7: данные для отчётов.
-- Выполнить целиком в Supabase → SQL Editor.

-- Суммы по месяцу, типу записи и категории за период [from_date, to_date).
-- p_wallet = null означает «все кошельки». security invoker: RLS продолжает действовать.
create or replace function public.report_rows(from_date date, to_date date, p_wallet uuid default null)
returns table (month date, type text, category_id uuid, total_bani bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    date_trunc('month', t.date)::date,
    t.type,
    t.category_id,
    sum(t.amount_bani)::bigint
  from public.transactions t
  where t.date >= from_date
    and t.date < to_date
    and (p_wallet is null or t.wallet_id = p_wallet)
  group by 1, 2, 3;
$$;

revoke execute on function public.report_rows(date, date, uuid) from public, anon;
grant execute on function public.report_rows(date, date, uuid) to authenticated;
