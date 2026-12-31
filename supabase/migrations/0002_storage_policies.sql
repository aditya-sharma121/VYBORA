-- ============================================================================
-- VYBORA — Supabase Storage Buckets & Policies
-- Run this after 0001_initial_schema.sql in Supabase Dashboard -> SQL Editor.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('audio', 'audio', true, 52428800, array['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg', 'audio/flac', 'audio/aac', 'audio/webm']),
  ('artwork', 'artwork', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- AUDIO bucket: authenticated read, admin-only upload/update/delete
create policy "audio_read_authenticated"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'audio');

create policy "audio_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'audio' and public.is_admin());

create policy "audio_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'audio' and public.is_admin());

create policy "audio_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'audio' and public.is_admin());

-- ARTWORK bucket: public read (for album covers & lock-screen metadata), admin-only write
create policy "artwork_read_public"
  on storage.objects for select
  to public
  using (bucket_id = 'artwork');

create policy "artwork_admin_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'artwork' and public.is_admin());

create policy "artwork_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'artwork' and public.is_admin());

-- AVATARS bucket: public read, users can upload/update only inside their own folder (<user_id>/*)
create policy "avatars_read_public"
  on storage.objects for select
  to public
  using (bucket_id = 'avatars');

create policy "avatars_user_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_user_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_user_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
