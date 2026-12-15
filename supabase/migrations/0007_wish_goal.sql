-- iMoney, шаг 8: связь желания с целью накопления.
-- Выполнить целиком в Supabase → SQL Editor. Повторный запуск безопасен.
-- RLS на таблице wishes уже включена (0001), новых таблиц нет.
alter table public.wishes
  add column if not exists goal_id uuid references public.goals (id) on delete set null;
