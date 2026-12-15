-- iMoney, шаг 2: схема, Row Level Security.
-- Выполнить целиком в Supabase → SQL Editor. Деньги: целые бани (1 лей = 100 бани), MDL.

-- ── Участники ─────────────────────────────────────────────────────────────
create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null
);

-- Доступ только у тех, кто есть в members. security definer, чтобы политика
-- на самой members не зацикливалась.
create function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.members where user_id = auth.uid());
$$;

-- ── Данные ────────────────────────────────────────────────────────────────
create table public.wallets (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null,
  opening_balance_bani bigint not null default 0,
  monthly_limit_bani   bigint check (monthly_limit_bani is null or monthly_limit_bani >= 0),
  created_at           timestamptz not null default now()
);

create table public.categories (
  id        uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete restrict,
  kind      text not null check (kind in ('expense', 'income')),
  name      text not null,
  icon      text not null default 'IconCircle',
  archived  boolean not null default false,
  -- два уровня максимум проверяется в приложении; доходы плоские
  check (kind = 'expense' or parent_id is null)
);

create table public.goals (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  target_bani bigint check (target_bani is null or target_bani > 0),
  is_cushion  boolean not null default false,
  created_at  timestamptz not null default now()
);
-- подушка одна
create unique index goals_one_cushion on public.goals (is_cushion) where is_cushion;

create table public.transactions (
  id          uuid primary key default gen_random_uuid(),
  wallet_id   uuid not null references public.wallets (id) on delete restrict,
  type        text not null check (type in ('expense', 'income', 'savings_deposit', 'savings_purchase')),
  category_id uuid references public.categories (id) on delete restrict,
  amount_bani bigint not null check (amount_bani > 0),
  date        date not null default current_date,
  note        text,
  goal_id     uuid references public.goals (id) on delete restrict,
  created_by  uuid not null default auth.uid() references auth.users (id),
  created_at  timestamptz not null default now(),
  check (type not in ('savings_deposit', 'savings_purchase') or goal_id is not null)
);
create index transactions_wallet_date on public.transactions (wallet_id, date desc);

create table public.wishes (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  url        text,
  image_url  text,
  price_bani bigint check (price_bani is null or price_bani >= 0),
  note       text,
  status     text not null default 'active' check (status in ('active', 'goal', 'bought', 'dropped')),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.budgets (
  id          uuid primary key default gen_random_uuid(),
  wallet_id   uuid not null references public.wallets (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  amount_bani bigint not null check (amount_bani >= 0),
  unique (wallet_id, category_id)
);

-- ── Row Level Security: на всех таблицах ──────────────────────────────────
alter table public.members      enable row level security;
alter table public.wallets      enable row level security;
alter table public.categories   enable row level security;
alter table public.goals        enable row level security;
alter table public.transactions enable row level security;
alter table public.wishes       enable row level security;
alter table public.budgets      enable row level security;

-- members: участник видит список, менять может только админ из панели Supabase.
create policy members_read on public.members
  for select to authenticated using (public.is_member());

-- Остальные таблицы: полный доступ участникам, анонимам ничего.
create policy wallets_all on public.wallets
  for all to authenticated using (public.is_member()) with check (public.is_member());
create policy categories_all on public.categories
  for all to authenticated using (public.is_member()) with check (public.is_member());
create policy goals_all on public.goals
  for all to authenticated using (public.is_member()) with check (public.is_member());
create policy transactions_all on public.transactions
  for all to authenticated using (public.is_member()) with check (public.is_member());
create policy wishes_all on public.wishes
  for all to authenticated using (public.is_member()) with check (public.is_member());
create policy budgets_all on public.budgets
  for all to authenticated using (public.is_member()) with check (public.is_member());

-- Лишние права anon не нужны: RLS и так закрывает, но снимаем явно.
revoke all on all tables in schema public from anon;
