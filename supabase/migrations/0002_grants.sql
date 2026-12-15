-- iMoney, шаг 2 (доп.): права для роли authenticated.
-- Без них вошедший пользователь получает «permission denied for table ...»
-- ещё до проверки RLS. Анонимам по-прежнему ничего (см. revoke в 0001).
-- Выполнить целиком в Supabase → SQL Editor.

grant usage on schema public to authenticated;

-- members читаем только; менять может админ из панели Supabase.
grant select on public.members to authenticated;

grant select, insert, update, delete on
  public.wallets,
  public.categories,
  public.goals,
  public.transactions,
  public.wishes,
  public.budgets
to authenticated;

-- Новые таблицы из следующих шагов получат те же права автоматически,
-- а доступ всё равно ограничивает RLS (is_member()).
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
