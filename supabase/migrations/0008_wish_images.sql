-- iMoney, шаг 8: картинки желаний в закрытом хранилище Supabase.
-- Выполнить целиком в Supabase → SQL Editor. Повторный запуск безопасен.

alter table public.wishes add column if not exists image_path text;

-- Закрытая корзина (не public), только JPEG до 1 МБ: приложение сжимает фото перед загрузкой.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wish-images', 'wish-images', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

-- Доступ только участникам (is_member), как у остальных таблиц.
drop policy if exists wish_images_select on storage.objects;
drop policy if exists wish_images_insert on storage.objects;
drop policy if exists wish_images_update on storage.objects;
drop policy if exists wish_images_delete on storage.objects;

create policy wish_images_select on storage.objects
  for select to authenticated using (bucket_id = 'wish-images' and public.is_member());
create policy wish_images_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'wish-images' and public.is_member());
create policy wish_images_update on storage.objects
  for update to authenticated
  using (bucket_id = 'wish-images' and public.is_member())
  with check (bucket_id = 'wish-images' and public.is_member());
create policy wish_images_delete on storage.objects
  for delete to authenticated using (bucket_id = 'wish-images' and public.is_member());
