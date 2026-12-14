drop policy if exists "fotos public read" on storage.objects;
create policy "fotos published photos read" on storage.objects for select to anon, authenticated using (
 bucket_id = 'fotos' and (
 exists (select 1 from public.gallery_photos g where g.image_url = storage.objects.name)
 or exists (select 1 from public.members_public m where m.photo_url = storage.objects.name)
 )
);
create policy "fotos approved editors read" on storage.objects for select to authenticated using (bucket_id = 'fotos' and public.is_editor());