-- iMoney, шаг 5: корректировка остатка и сводка по кошелькам.
-- Выполнить целиком в Supabase → SQL Editor.

-- 1. Новый тип записи «adjustment» («Сверить с банком»). Сумма со знаком:
--    плюс, если на счёте оказалось больше, минус, если меньше. Для остальных типов сумма > 0.
alter table public.transactions
  drop constraint if exists transactions_type_check,
  drop constraint if exists transactions_amount_bani_check,
  drop constraint if exists transactions_amount_check;

alter table public.transactions
  add constraint transactions_type_check
    check (type in ('expense', 'income', 'savings_deposit', 'savings_purchase', 'adjustment')),
  add constraint transactions_amount_check
    check ((type = 'adjustment' and amount_bani <> 0) or (type <> 'adjustment' and amount_bani > 0));

-- 2. Сводка по кошелькам. Считается в базе, чтобы не упираться в лимит строк API.
--    security invoker: работает с правами вызывающего, RLS (is_member) продолжает действовать.
--    balance = стартовый остаток + доходы − траты − взносы в накопления ± корректировки.
--    «Покупка из накоплений» остаток кошелька не меняет.
--    spent_month = траты (только expense) с month_start до конца месяца.
--    saved = взносы минус покупки из накоплений (общая сумма «Накоплено»).
create or replace function public.wallet_summary(month_start date)
returns table (wallet_id uuid, balance_bani bigint, spent_month_bani bigint, saved_bani bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    w.id,
    (w.opening_balance_bani + coalesce(sum(
      case t.type
        when 'income' then t.amount_bani
        when 'expense' then -t.amount_bani
        when 'savings_deposit' then -t.amount_bani
        when 'adjustment' then t.amount_bani
        else 0
      end), 0))::bigint,
    coalesce(sum(
      case when t.type = 'expense'
                and t.date >= month_start
                and t.date < (month_start + interval '1 month')::date
           then t.amount_bani else 0 end), 0)::bigint,
    coalesce(sum(
      case t.type
        when 'savings_deposit' then t.amount_bani
        when 'savings_purchase' then -t.amount_bani
        else 0
      end), 0)::bigint
  from public.wallets w
  left join public.transactions t on t.wallet_id = w.id
  group by w.id, w.opening_balance_bani;
$$;

revoke execute on function public.wallet_summary(date) from public, anon;
grant execute on function public.wallet_summary(date) to authenticated;
