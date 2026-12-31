-- ============================================================================
-- VYBORA — Supabase PostgreSQL Schema & Row Level Security Migration
-- Run this script in your Supabase Dashboard -> SQL Editor (or via Supabase CLI).
-- Tagline: Feel Every Beat.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. UTILITY TRIGGERS & HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. TABLES
-- ----------------------------------------------------------------------------

-- Profiles (linked 1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text unique not null,
  display_name text not null default 'Listener' check (char_length(trim(display_name)) between 1 and 80),
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  audio_quality text not null default 'high' check (audio_quality in ('standard', 'high', 'lossless')),
  autoplay boolean not null default true,
  crossfade_seconds integer not null default 0 check (crossfade_seconds between 0 and 12),
  accent_theme text not null default 'violet' check (accent_theme in ('violet', 'amethyst', 'midnight', 'orchid')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Artists
create table if not exists public.artists (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(trim(name)) between 1 and 120),
  bio text default '',
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Albums
create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 160),
  artist_id uuid not null references public.artists (id) on delete restrict,
  artwork_url text,
  release_year integer check (release_year between 1900 and 2100),
  genre text default 'Electronic',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (title, artist_id)
);

-- Songs (licensed / original tracks only)
create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 160),
  artist_id uuid not null references public.artists (id) on delete restrict,
  album_id uuid references public.albums (id) on delete set null,
  artwork_url text,
  audio_url text not null check (char_length(trim(audio_url)) > 0),
  storage_path text,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  genre text not null default 'Electronic',
  license_type text not null check (
    license_type in ('CC0', 'CC-BY', 'CC-BY-SA', 'Royalty-Free', 'Original', 'Authorized')
  ),
  license_source text not null default '',
  attribution text not null default '',
  play_count bigint not null default 0 check (play_count >= 0),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Playlists (personal & shared)
create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 400),
  cover_url text,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  is_shared boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Playlist Songs
create table if not exists public.playlist_songs (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  position integer not null default 0 check (position >= 0),
  added_at timestamptz not null default timezone('utc', now()),
  unique (playlist_id, song_id)
);

-- Playlist Members (collaboration permissions)
create table if not exists public.playlist_members (
  id uuid primary key default gen_random_uuid(),
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'editor' check (role in ('viewer', 'editor')),
  added_at timestamptz not null default timezone('utc', now()),
  unique (playlist_id, user_id)
);

-- Favorites (personal per user)
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, song_id)
);

-- Recently Played (personal per user)
create table if not exists public.recently_played (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  played_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 3. INDEXES
-- ----------------------------------------------------------------------------

create index if not exists idx_albums_artist_id on public.albums (artist_id);
create index if not exists idx_songs_artist_id on public.songs (artist_id);
create index if not exists idx_songs_album_id on public.songs (album_id);
create index if not exists idx_songs_genre on public.songs (genre);
create index if not exists idx_songs_created_at on public.songs (created_at desc);
create index if not exists idx_playlists_owner_id on public.playlists (owner_id);
create index if not exists idx_playlists_is_shared on public.playlists (is_shared) where is_shared = true;
create index if not exists idx_playlist_songs_playlist on public.playlist_songs (playlist_id, position);
create index if not exists idx_playlist_members_playlist on public.playlist_members (playlist_id);
create index if not exists idx_playlist_members_user on public.playlist_members (user_id);
create index if not exists idx_favorites_user on public.favorites (user_id, created_at desc);
create index if not exists idx_recently_played_user on public.recently_played (user_id, played_at desc);

-- ----------------------------------------------------------------------------
-- 4. UPDATED_AT & AUTH TRIGGERS
-- ----------------------------------------------------------------------------

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_artists_updated_at on public.artists;
create trigger trg_artists_updated_at
  before update on public.artists
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_albums_updated_at on public.albums;
create trigger trg_albums_updated_at
  before update on public.albums
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_songs_updated_at on public.songs;
create trigger trg_songs_updated_at
  before update on public.songs
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_playlists_updated_at on public.playlists;
create trigger trg_playlists_updated_at
  before update on public.playlists
  for each row execute function public.handle_updated_at();

-- Auto-create profile when a user signs up (always role = 'user')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1)),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent non-admin users from escalating their own role
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if not exists (
      select 1 from public.profiles where id = auth.uid() and role = 'admin'
    ) then
      raise exception 'Only admins can modify user roles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- ----------------------------------------------------------------------------
-- 5. RLS HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.can_view_playlist(target_playlist_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.playlists p
    where p.id = target_playlist_id
      and (
        p.owner_id = auth.uid()
        or p.is_shared = true
        or exists (
          select 1 from public.playlist_members pm
          where pm.playlist_id = p.id and pm.user_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.can_edit_playlist(target_playlist_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.playlists p
    where p.id = target_playlist_id
      and (
        p.owner_id = auth.uid()
        or exists (
          select 1 from public.playlist_members pm
          where pm.playlist_id = p.id
            and pm.user_id = auth.uid()
            and pm.role = 'editor'
        )
      )
  );
$$;

-- Safe RPC to increment song play count without giving users broad UPDATE on songs
create or replace function public.increment_play_count(target_song_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.songs
  set play_count = play_count + 1
  where id = target_song_id;
$$;

revoke all on function public.increment_play_count(uuid) from public;
grant execute on function public.increment_play_count(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.artists enable row level security;
alter table public.albums enable row level security;
alter table public.songs enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;
alter table public.playlist_members enable row level security;
alter table public.favorites enable row level security;
alter table public.recently_played enable row level security;

-- PROFILES: users can view community basic profiles (for playlist sharing), edit only their own
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_admin() or true);

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ARTISTS: authenticated users read, only admins manage
create policy "artists_select_all"
  on public.artists for select
  to authenticated
  using (true);

create policy "artists_admin_insert"
  on public.artists for insert
  to authenticated
  with check (public.is_admin());

create policy "artists_admin_update"
  on public.artists for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "artists_admin_delete"
  on public.artists for delete
  to authenticated
  using (public.is_admin());

-- ALBUMS: authenticated users read, only admins manage
create policy "albums_select_all"
  on public.albums for select
  to authenticated
  using (true);

create policy "albums_admin_insert"
  on public.albums for insert
  to authenticated
  with check (public.is_admin());

create policy "albums_admin_update"
  on public.albums for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "albums_admin_delete"
  on public.albums for delete
  to authenticated
  using (public.is_admin());

-- SONGS: authenticated users read shared catalogue, only admins upload/edit/delete
create policy "songs_select_all"
  on public.songs for select
  to authenticated
  using (true);

create policy "songs_admin_insert"
  on public.songs for insert
  to authenticated
  with check (public.is_admin());

create policy "songs_admin_update"
  on public.songs for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "songs_admin_delete"
  on public.songs for delete
  to authenticated
  using (public.is_admin());

-- PLAYLISTS: private unless shared or member; owner manages metadata & deletion
create policy "playlists_select_authorized"
  on public.playlists for select
  to authenticated
  using (public.can_view_playlist(id));

create policy "playlists_insert_own"
  on public.playlists for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy "playlists_update_owner_or_editor"
  on public.playlists for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "playlists_delete_owner"
  on public.playlists for delete
  to authenticated
  using (owner_id = auth.uid());

-- PLAYLIST_SONGS: viewable if playlist is viewable; editable by owner or editor member
create policy "playlist_songs_select"
  on public.playlist_songs for select
  to authenticated
  using (public.can_view_playlist(playlist_id));

create policy "playlist_songs_insert"
  on public.playlist_songs for insert
  to authenticated
  with check (public.can_edit_playlist(playlist_id));

create policy "playlist_songs_update"
  on public.playlist_songs for update
  to authenticated
  using (public.can_edit_playlist(playlist_id))
  with check (public.can_edit_playlist(playlist_id));

create policy "playlist_songs_delete"
  on public.playlist_songs for delete
  to authenticated
  using (public.can_edit_playlist(playlist_id));

-- PLAYLIST_MEMBERS: owner manages collaborators; members can view their own membership
create policy "playlist_members_select"
  on public.playlist_members for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.owner_id = auth.uid()
    )
  );

create policy "playlist_members_insert_owner"
  on public.playlist_members for insert
  to authenticated
  with check (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.owner_id = auth.uid()
    )
  );

create policy "playlist_members_update_owner"
  on public.playlist_members for update
  to authenticated
  using (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.owner_id = auth.uid()
    )
  );

create policy "playlist_members_delete_owner_or_self"
  on public.playlist_members for delete
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.playlists p
      where p.id = playlist_id and p.owner_id = auth.uid()
    )
  );

-- FAVORITES: strictly personal
create policy "favorites_select_own"
  on public.favorites for select
  to authenticated
  using (user_id = auth.uid());

create policy "favorites_insert_own"
  on public.favorites for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "favorites_delete_own"
  on public.favorites for delete
  to authenticated
  using (user_id = auth.uid());

-- RECENTLY_PLAYED: strictly personal
create policy "recently_played_select_own"
  on public.recently_played for select
  to authenticated
  using (user_id = auth.uid());

create policy "recently_played_insert_own"
  on public.recently_played for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "recently_played_delete_own"
  on public.recently_played for delete
  to authenticated
  using (user_id = auth.uid());
