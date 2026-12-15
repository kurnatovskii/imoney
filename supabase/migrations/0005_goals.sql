-- iMoney, шаг 6: накопления — подушка, цели, «Куплено».
-- Выполнить целиком в Supabase → SQL Editor. Повторный запуск безопасен.

-- Цель закрывается кнопкой «Куплено»: closed_at хранит момент закрытия.
alter table public.goals add column if not exists closed_at timestamptz;

-- Подушка безопасности создаётся сама, одна на всех (см. индекс goals_one_cushion).
insert into public.goals (name, is_cushion)
select 'Подушка безопасности', true
where not exists (select 1 from public.goals where is_cushion);

-- Сколько накоплено по каждой цели: взносы минус покупки из накоплений.
-- security invoker: RLS (is_member) продолжает действовать.
create or replace function public.goal_summary()
returns table (goal_id uuid, saved_bani bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    g.id,
    coalesce(sum(
      case t.type
        when 'savings_deposit' then t.amount_bani
        when 'savings_purchase' then -t.amount_bani
        else 0
      end), 0)::bigint
  from public.goals g
  left join public.transactions t on t.goal_id = g.id
  group by g.id;
$$;

revoke execute on function public.goal_summary() from public, anon;
grant execute on function public.goal_summary() to authenticated;
