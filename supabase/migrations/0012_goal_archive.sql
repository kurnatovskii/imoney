-- iMoney: архив купленных целей. Купленное можно убрать в архив и вернуть обратно.
-- Выполнить целиком в Supabase → SQL Editor. Повторный запуск безопасен.
alter table public.goals add column if not exists archived_at timestamptz;
