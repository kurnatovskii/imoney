-- iMoney, шаг 3: стартовые категории (docs/requirements.md).
-- Выполнить в Supabase → SQL Editor. Повторный запуск безопасен: если категории
-- уже есть, ничего не делает. Запись хранится на уровне подкатегории, поэтому в
-- группах без перечисленных подкатегорий добавлена «Другое».
do $$
declare g uuid;
begin
  if exists (select 1 from public.categories) then
    return;
  end if;

  insert into public.categories (kind, name, icon) values ('expense', 'Еда', 'IconToolsKitchen2') returning id into g;
  insert into public.categories (parent_id, kind, name, icon) values
    (g, 'expense', 'Продукты', 'IconShoppingCart'),
    (g, 'expense', 'Кофе', 'IconCoffee'),
    (g, 'expense', 'Кафе и рестораны', 'IconPizza'),
    (g, 'expense', 'Доставка', 'IconMotorbike'),
    (g, 'expense', 'Сладкое', 'IconCandy'),
    (g, 'expense', 'Алкоголь', 'IconGlassCocktail');

  insert into public.categories (kind, name, icon) values ('expense', 'Транспорт', 'IconBus') returning id into g;
  insert into public.categories (parent_id, kind, name, icon) values (g, 'expense', 'Другое', 'IconDots');

  insert into public.categories (kind, name, icon) values ('expense', 'Дом', 'IconHome') returning id into g;
  insert into public.categories (parent_id, kind, name, icon) values (g, 'expense', 'Другое', 'IconDots');

  insert into public.categories (kind, name, icon) values ('expense', 'Здоровье', 'IconHeartbeat') returning id into g;
  insert into public.categories (parent_id, kind, name, icon) values (g, 'expense', 'Другое', 'IconDots');

  insert into public.categories (kind, name, icon) values ('expense', 'Досуг', 'IconMovie') returning id into g;
  insert into public.categories (parent_id, kind, name, icon) values (g, 'expense', 'Другое', 'IconDots');

  insert into public.categories (kind, name, icon) values ('expense', 'Личное', 'IconSparkles') returning id into g;
  insert into public.categories (parent_id, kind, name, icon) values (g, 'expense', 'Другое', 'IconDots');

  -- Доходы: плоский список
  insert into public.categories (kind, name, icon) values
    ('income', 'Зарплата', 'IconCash'),
    ('income', 'Подработка', 'IconBriefcase'),
    ('income', 'Другое', 'IconDots');
end $$;
