-- iMoney: кошелёк не может уйти в минус.
-- Выполнить целиком в Supabase → SQL Editor. Повторный запуск безопасен.
-- Блокируются траты (expense) и взносы в накопления (savings_deposit), после которых остаток < 0.
-- Доходы, покупки из накоплений и «Сверка с банком» не блокируются: сверка отражает реальный счёт.
-- security invoker: RLS продолжает действовать.
create or replace function public.check_wallet_balance()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  delta bigint;
  bal   bigint;
begin
  delta := case new.type
    when 'expense' then -new.amount_bani
    when 'savings_deposit' then -new.amount_bani
    else 0
  end;
  if delta >= 0 then
    return new;
  end if;

  -- Блокируем строку кошелька, чтобы два одновременных списания не прошли вместе.
  perform 1 from public.wallets where id = new.wallet_id for update;

  select w.opening_balance_bani + coalesce(sum(
           case t.type
             when 'income' then t.amount_bani
             when 'expense' then -t.amount_bani
             when 'savings_deposit' then -t.amount_bani
             when 'adjustment' then t.amount_bani
             else 0
           end), 0)
    into bal
    from public.wallets w
    left join public.transactions t
      on t.wallet_id = w.id and (tg_op = 'INSERT' or t.id <> new.id)
   where w.id = new.wallet_id
   group by w.opening_balance_bani;

  if bal + delta < 0 then
    raise exception 'Недостаточно средств в кошельке: на счёте % L, не хватает % L',
      to_char(greatest(bal, 0) / 100.0, 'FM999G999G990D00'),
      to_char((-(bal + delta)) / 100.0, 'FM999G999G990D00');
  end if;
  return new;
end;
$$;

drop trigger if exists transactions_no_negative on public.transactions;
create trigger transactions_no_negative
  before insert or update on public.transactions
  for each row execute function public.check_wallet_balance();
