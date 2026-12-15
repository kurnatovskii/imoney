# Деплой на GitHub Pages

Адрес: `https://<аккаунт>.github.io/imoney/`. Сборка и публикация идут сами при каждом пуше в `main` (`.github/workflows/deploy.yml`): тесты, затем `npm run build`, затем публикация.

## Разовая настройка
1. Репозиторий → Settings → Secrets and variables → Actions → два секрета: `VITE_SUPABASE_URL` и `VITE_SUPABASE_ANON_KEY` (значения из `.env.local`, только публичный ключ).
2. Репозиторий → Settings → Pages → Source: **GitHub Actions**.
3. Supabase → Authentication → URL Configuration: Site URL и Redirect URLs добавить адрес сайта.

## Локально
Из-за подпапки Pages приложение открывается на `http://localhost:5173/imoney/`.

## Установка на iPhone
Открыть адрес в Safari → «Поделиться» → «На экран Домой». Данные входа живут в localStorage того контекста, где открыто приложение: после установки войти нужно один раз заново.
