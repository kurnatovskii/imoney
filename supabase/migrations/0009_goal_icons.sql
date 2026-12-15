-- iMoney, шаг 8+: иконки у накоплений (подушка и цели).
-- Выполнить целиком в Supabase → SQL Editor. Повторный запуск безопасен.
-- Имя иконки — из набора Tabler (src/lib/icons.tsx), как у категорий.
alter table public.goals add column if not exists icon text not null default 'IconStar';

-- Подушке — зонтик, если иконка ещё не менялась.
update public.goals set icon = 'IconUmbrella' where is_cushion and icon = 'IconStar';
