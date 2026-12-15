# Supabase: настройка для шага 2

Всё это делается руками в панели Supabase. Пароль базы и ключ `service_role` никому не отправлять и не коммитить.

1. **Проект.** supabase.com → New project `imoney`, регион Frankfurt.
2. **Аккаунты.** Authentication → Users → Add user → «Create new user»: почта и пароль для каждого из двух участников. Отметить «Auto Confirm User».
3. **Регистрация закрыта.** Authentication → Sign In / Providers → выключить «Allow new users to sign up».
4. **Схема и права.** SQL Editor → по очереди вставить и выполнить (Run) `supabase/migrations/0001_init.sql`, затем `supabase/migrations/0002_grants.sql`. Без второго вход закончится ошибкой «permission denied for table members».
5. **Участники.** В Authentication → Users скопировать UUID каждого пользователя и выполнить в SQL Editor:

   ```sql
   insert into public.members (user_id, name) values
     ('<uuid участника 1>', 'Участник 1'),
     ('<uuid участника 2>', 'Участник 2');
   ```

6. **Ключи для приложения.** Project URL собирается из Project ID (Project Settings → General): `https://<Project ID>.supabase.co`. Ключ: Project Settings → API Keys → **Publishable key** (`sb_publishable_...`, он же бывший anon). Secret key (`sb_secret_...`) не использовать. Создать в корне проекта файл `.env.local`:

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```

   `.env.local` в git не попадает. Ключ `service_role` сюда не класть.
7. **Сессия.** Authentication → Sessions: не включать «Time-box user sessions» и «Inactivity timeout» (по умолчанию выключены), чтобы вход не сбрасывался.
