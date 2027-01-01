-- ============================================================================
-- VYBORA — Enable Supabase Realtime for Live Catalogue & Playlist Sync
-- Run this after 0001_initial_schema.sql in Supabase Dashboard -> SQL Editor.
-- ============================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'songs'
  ) then
    alter publication supabase_realtime add table public.songs;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'albums'
  ) then
    alter publication supabase_realtime add table public.albums;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'artists'
  ) then
    alter publication supabase_realtime add table public.artists;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'playlists'
  ) then
    alter publication supabase_realtime add table public.playlists;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'playlist_songs'
  ) then
    alter publication supabase_realtime add table public.playlist_songs;
  end if;
end $$;
