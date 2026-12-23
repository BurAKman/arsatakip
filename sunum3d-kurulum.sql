-- Arsa Takip, 3D sunum kartları için kısa bağlantı deposu.
-- Supabase > SQL Editor > hepsini yapıştır > Run. Bir kere yeter, tekrar çalıştırmak zarar vermez.
-- Depoda sadece müşteriye gönderilen kart bilgisi durur: fiyat, malik ve maliyet girmez. Dosya adları tahmin edilemez, liste dışarıya kapalıdır.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('sunum3d', 'sunum3d', true, 3145728, array['application/json'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['application/json'];
drop policy if exists s3d_ekle on storage.objects; create policy s3d_ekle on storage.objects for insert to authenticated with check (bucket_id = 'sunum3d' and public.ben_yonetici());
drop policy if exists s3d_oku on storage.objects; create policy s3d_oku on storage.objects for select to authenticated using (bucket_id = 'sunum3d' and public.ben_yonetici());
drop policy if exists s3d_sil on storage.objects; create policy s3d_sil on storage.objects for delete to authenticated using (bucket_id = 'sunum3d' and public.ben_yonetici());
