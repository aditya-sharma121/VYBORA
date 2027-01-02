import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useServer } from '@/context/ServerContext';
import { SEED_ALBUMS, SEED_ARTISTS, SEED_PLAYLISTS, SEED_SONGS } from '@/data/seedCatalogue';
import { fetchServerSongs, uploadToApServer } from '@/lib/apMusicApi';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { createId, generateGradientArtwork } from '@/lib/utils';
import { sanitizeFilename, validateAudioFile, validateImageFile } from '@/lib/validation';
import type {
  Album,
  Artist,
  Playlist,
  RecentlyPlayedEntry,
  Song,
  UploadTrackInput,
} from '@/types/music';

interface LibraryContextValue {
  songs: Song[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  favoriteIds: string[];
  recentlyPlayed: RecentlyPlayedEntry[];
  playHistory: RecentlyPlayedEntry[];
  mostPlayedSongs: Song[];
  isLoading: boolean;
  error: string | null;
  realtimeStatus: 'connected' | 'connecting' | 'local-preview';
  liveNotice: string | null;
  clearLiveNotice: () => void;
  isFavorite: (songId: string) => boolean;
  toggleFavorite: (songId: string) => Promise<void>;
  recordPlay: (songId: string) => Promise<void>;
  createPlaylist: (name: string, description: string, isShared: boolean) => Promise<{ playlist: Playlist | null; error: string | null }>;
  renamePlaylist: (playlistId: string, name: string, description?: string, isShared?: boolean) => Promise<{ error: string | null }>;
  deletePlaylist: (playlistId: string) => Promise<{ error: string | null }>;
  addSongToPlaylist: (playlistId: string, songId: string) => Promise<{ error: string | null }>;
  removeSongFromPlaylist: (playlistId: string, songId: string) => Promise<{ error: string | null }>;
  uploadTrack: (input: UploadTrackInput) => Promise<{ song: Song | null; error: string | null }>;
  updateSong: (songId: string, updates: Partial<Pick<Song, 'title' | 'genre' | 'license_type' | 'license_source' | 'attribution'>>) => Promise<{ error: string | null }>;
  deleteSong: (songId: string) => Promise<{ error: string | null }>;
  searchCatalogue: (query: string) => {
    songs: Song[];
    artists: Artist[];
    albums: Album[];
    playlists: Playlist[];
  };
  refreshLibrary: (options?: { silent?: boolean }) => Promise<void>;
}

const STORAGE_KEYS = {
  playlists: 'vybora_playlists_v1',
  favorites: 'vybora_favorites_v1',
  recent: 'vybora_recent_v1',
  history: 'vybora_play_history_v1',
  playCounts: 'vybora_play_counts_v1',
  customSongs: 'vybora_custom_songs_v1',
};

const LibraryContext = createContext<LibraryContextValue | null>(null);

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const AP_CATALOGUE_CACHE_PREFIX = 'vybora_ap_catalogue_v1:';

function getConfiguredApUrl(): string {
  const envUrl = import.meta.env.VITE_AP_SERVER_URL?.trim();
  if (envUrl) return envUrl.replace(/\\/+$/, '');
  try {
    return (localStorage.getItem('vybora_ap_server_url_v1') ?? '').replace(/\\/+$/, '');
  } catch {
    return '';
  }
}

function readApCatalogueCache(): Song[] {
  const url = getConfiguredApUrl();
  if (!url) return [];
  return readJson<Song[]>(AP_CATALOGUE_CACHE_PREFIX + encodeURIComponent(url), []);
}

function writeApCatalogueCache(url: string, songs: Song[]): void {
  try {
    localStorage.setItem(AP_CATALOGUE_CACHE_PREFIX + encodeURIComponent(url.replace(/\\/+$/, '')), JSON.stringify(songs));
  } catch {
    // A full or disabled storage must never block playback or catalogue refresh.
  }
}

function deriveArtistsFromSongs(songs: Song[]): Artist[] {
  const seen = new Map<string, Artist>();
  for (const song of songs) {
    if (!seen.has(song.artist_id)) {
      seen.set(song.artist_id, {
        id: song.artist_id,
        name: song.artist_name,
        bio: '',
        avatar_url: song.artwork_url,
        created_at: song.created_at,
      });
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function deriveAlbumsFromSongs(songs: Song[]): Album[] {
  const seen = new Map<string, Album>();
  for (const song of songs) {
    const key = song.album_id ?? `album-${song.album_title}`;
    if (!seen.has(key)) {
      seen.set(key, {
        id: key,
        title: song.album_title,
        artist_id: song.artist_id,
        artist_name: song.artist_name,
        artwork_url: song.artwork_url,
        release_year: null,
        genre: song.genre,
        created_at: song.created_at,
      });
    }
  }
  return Array.from(seen.values());
}

export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const {
    serverUrl,
    isConfigured: isApServerConfigured,
    connectionStatus: apConnectionStatus,
    syncVersion,
  } = useServer();
  const [songs, setSongs] = useState<Song[]>(() => {
    if (!isApServerConfigured) return SEED_SONGS;
    return readApCatalogueCache();
  });
  const [artists, setArtists] = useState<Artist[]>(() => {
    if (!isApServerConfigured) return SEED_ARTISTS;
    return deriveArtistsFromSongs(readApCatalogueCache());
  });
  const [albums, setAlbums] = useState<Album[]>(() => {
    if (!isApServerConfigured) return SEED_ALBUMS;
    return deriveAlbumsFromSongs(readApCatalogueCache());
  });
  const [playlists, setPlaylists] = useState<Playlist[]>(() =>
    readJson<Playlist[]>(STORAGE_KEYS.playlists, isApServerConfigured ? [] : SEED_PLAYLISTS)
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.favorites, isApServerConfigured ? [] : ['song-violet-drift'])
  );
  const [recentlyPlayed, setRecentlyPlayed] = useState<RecentlyPlayedEntry[]>(() =>
    readJson<RecentlyPlayedEntry[]>(
      STORAGE_KEYS.recent,
      isApServerConfigured
        ? []
        : [
            { song_id: 'song-midnight-pulse', played_at: new Date(Date.now() - 1000 * 60 * 18).toISOString() },
            { song_id: 'song-violet-drift', played_at: new Date(Date.now() - 1000 * 60 * 48).toISOString() },
          ]
    )
  );
  const [playHistory, setPlayHistory] = useState<RecentlyPlayedEntry[]>(() =>
    readJson<RecentlyPlayedEntry[]>(STORAGE_KEYS.history, [])
  );
  const [playCounts, setPlayCounts] = useState<Record<string, number>>(() =>
    readJson<Record<string, number>>(STORAGE_KEYS.playCounts, {})
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<'connected' | 'connecting' | 'local-preview'>(
    isSupabaseConfigured ? 'connecting' : 'local-preview'
  );
  const [liveNotice, setLiveNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLiveNotice = useCallback(() => {
    setLiveNotice(null);
  }, []);

  const showLiveNotice = useCallback((message: string) => {
    setLiveNotice(message);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setLiveNotice(null);
    }, 4500);
  }, []);

  const persistLocal = useCallback((key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore quota exceeded
    }
  }, []);

  const refreshLibrary = useCallback(async (options?: { silent?: boolean }) => {
    if (isApServerConfigured && serverUrl) {
      // Stale-while-revalidate: show the last complete catalogue immediately,
      // then refresh it in the background. This keeps repeat opens usable on 3G.
      const cachedSongs = readJson<Song[]>(
        AP_CATALOGUE_CACHE_PREFIX + encodeURIComponent(serverUrl.replace(/\\/+$/, '')),
        []
      );
      if (cachedSongs.length > 0) {
        setSongs(cachedSongs);
        setArtists(deriveArtistsFromSongs(cachedSongs));
        setAlbums(deriveAlbumsFromSongs(cachedSongs));
        setIsLoading(false);
      } else if (!options?.silent) {
        setIsLoading(true);
      }
      setError(null);
      try {
        const fetchedSongs = await fetchServerSongs(serverUrl);
        const counts = readJson<Record<string, number>>(STORAGE_KEYS.playCounts, {});
        const enriched = fetchedSongs.map((s) => ({
          ...s,
          play_count: counts[s.id] ?? s.play_count ?? 0,
        }));
        writeApCatalogueCache(serverUrl, enriched);
        setSongs(enriched);
        setArtists(deriveArtistsFromSongs(enriched));
        setAlbums(deriveAlbumsFromSongs(enriched));
        setPlaylists(readJson<Playlist[]>(STORAGE_KEYS.playlists, []));
        setFavoriteIds(readJson<string[]>(STORAGE_KEYS.favorites, []));
        setRecentlyPlayed(readJson<RecentlyPlayedEntry[]>(STORAGE_KEYS.recent, []));
        setRealtimeStatus('connected');
      } catch (err) {
        // Keep cached songs playable while the server is slow or temporarily offline.
        if (cachedSongs.length === 0) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to reach AP Music Server. Check Wi-Fi or Server Settings.'
          );
        }
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!isSupabaseConfigured || !supabase || !isAuthenticated || !user) {
      const customSongs = readJson<Song[]>(STORAGE_KEYS.customSongs, []);
      setSongs([...customSongs, ...SEED_SONGS]);
      setArtists(SEED_ARTISTS);
      setAlbums(SEED_ALBUMS);
      setPlaylists(readJson<Playlist[]>(STORAGE_KEYS.playlists, SEED_PLAYLISTS));
      setFavoriteIds(readJson<string[]>(STORAGE_KEYS.favorites, ['song-violet-drift']));
      setRecentlyPlayed(readJson<RecentlyPlayedEntry[]>(STORAGE_KEYS.recent, []));
      setRealtimeStatus('local-preview');
      return;
    }

    if (!options?.silent) {
      setIsLoading(true);
    }
    setError(null);
    try {
      const [artistsRes, albumsRes, songsRes, playlistsRes, plSongsRes, plMembersRes, favsRes, recentRes] =
        await Promise.all([
          supabase.from('artists').select('*').order('name'),
          supabase.from('albums').select('*, artists(name)').order('created_at', { ascending: false }),
          supabase.from('songs').select('*, artists(name), albums(title)').order('created_at', { ascending: false }),
          supabase.from('playlists').select('*, profiles(display_name)').order('updated_at', { ascending: false }),
          supabase.from('playlist_songs').select('playlist_id, song_id, position').order('position'),
          supabase.from('playlist_members').select('playlist_id, user_id'),
          supabase.from('favorites').select('song_id').eq('user_id', user.id),
          supabase.from('recently_played').select('song_id, played_at').eq('user_id', user.id).order('played_at', { ascending: false }).limit(25),
        ]);

      if (artistsRes.data && artistsRes.data.length > 0) {
        setArtists(artistsRes.data as Artist[]);
      }

      if (albumsRes.data && albumsRes.data.length > 0) {
        setAlbums(
          albumsRes.data.map((row: Record<string, unknown>) => ({
            id: String(row.id),
            title: String(row.title),
            artist_id: String(row.artist_id),
            artist_name: (row.artists as { name?: string } | null)?.name ?? 'Unknown Artist',
            artwork_url: (row.artwork_url as string | null) ?? null,
            release_year: (row.release_year as number | null) ?? null,
            genre: String(row.genre ?? 'Electronic'),
            created_at: String(row.created_at),
          }))
        );
      }

      if (songsRes.data && songsRes.data.length > 0) {
        const databaseSongs = songsRes.data.map((row: Record<string, unknown>) => ({
          id: String(row.id),
          title: String(row.title),
          artist_id: String(row.artist_id),
          artist_name: (row.artists as { name?: string } | null)?.name ?? 'Unknown Artist',
          album_id: (row.album_id as string | null) ?? null,
          album_title: (row.albums as { title?: string } | null)?.title ?? 'Single',
          artwork_url: (row.artwork_url as string | null) ?? null,
          audio_url: String(row.audio_url),
          storage_path: (row.storage_path as string | null) ?? null,
          duration_seconds: Number(row.duration_seconds ?? 0),
          genre: String(row.genre ?? 'Electronic'),
          license_type: (row.license_type as Song['license_type']) ?? 'CC0',
          license_source: String(row.license_source ?? ''),
          attribution: String(row.attribution ?? ''),
          play_count: Number(row.play_count ?? 0),
          uploaded_by: (row.uploaded_by as string | null) ?? null,
          created_at: String(row.created_at),
        })) as Song[];
        // Keep built-in CC0 demo tracks available alongside database uploads.
        // Match by title + artist so existing database copies are not duplicated.
        const databaseKeys = new Set(
          databaseSongs.map((song) => `${song.title.trim().toLowerCase()}::${song.artist_name.trim().toLowerCase()}`)
        );
        const missingSeedSongs = SEED_SONGS.filter(
          (song) => !databaseKeys.has(`${song.title.trim().toLowerCase()}::${song.artist_name.trim().toLowerCase()}`)
        );
        setSongs([...databaseSongs, ...missingSeedSongs]);
      } else {
        // Fallback to built-in CC0 demo tracks until admin uploads real catalogue tracks
        setSongs(SEED_SONGS);
      }

      if (playlistsRes.data) {
        const songMap = new Map<string, string[]>();
        for (const row of plSongsRes.data ?? []) {
          const list = songMap.get(row.playlist_id) ?? [];
          list.push(row.song_id);
          songMap.set(row.playlist_id, list);
        }
        const memberMap = new Map<string, string[]>();
        for (const row of plMembersRes.data ?? []) {
          const list = memberMap.get(row.playlist_id) ?? [];
          list.push(row.user_id);
          memberMap.set(row.playlist_id, list);
        }
        setPlaylists(
          playlistsRes.data.map((row: Record<string, unknown>) => ({
            id: String(row.id),
            name: String(row.name),
            description: String(row.description ?? ''),
            cover_url: (row.cover_url as string | null) ?? null,
            owner_id: String(row.owner_id),
            owner_name: (row.profiles as { display_name?: string } | null)?.display_name ?? 'Friend',
            is_shared: Boolean(row.is_shared),
            song_ids: songMap.get(String(row.id)) ?? [],
            member_ids: memberMap.get(String(row.id)) ?? [],
            created_at: String(row.created_at),
            updated_at: String(row.updated_at),
          }))
        );
      }

      if (favsRes.data) {
        setFavoriteIds(favsRes.data.map((r) => r.song_id));
      }

      if (recentRes.data) {
        setRecentlyPlayed(recentRes.data as RecentlyPlayedEntry[]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load music library.');
    } finally {
      setIsLoading(false);
    }
  }, [isApServerConfigured, isAuthenticated, serverUrl, user]);

  useEffect(() => {
    void refreshLibrary();
  }, [refreshLibrary]);

  // Refresh automatically when AP Auto Music Sync or reconnect changes server library
  useEffect(() => {
    if (!isApServerConfigured || syncVersion === 0) return;
    void refreshLibrary({ silent: true });
    if (apConnectionStatus === 'online') {
      showLiveNotice('Music library synced from AP Music Server');
    }
  }, [apConnectionStatus, isApServerConfigured, refreshLibrary, showLiveNotice, syncVersion]);

  // Supabase Realtime: automatically sync new songs, albums, artists, and shared playlists across all devices
  useEffect(() => {
    if (isApServerConfigured || !isSupabaseConfigured || !supabase || !isAuthenticated || !user) {
      if (!isApServerConfigured) setRealtimeStatus('local-preview');
      return;
    }

    const client = supabase;
    setRealtimeStatus('connecting');
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleSync = (table: string, eventType: string) => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void refreshLibrary({ silent: true });
        if (table === 'songs' && eventType === 'INSERT') {
          showLiveNotice('New song added to VYBORA');
        } else if (table === 'songs' || table === 'albums' || table === 'artists') {
          showLiveNotice('Music catalogue synced live');
        } else if (table === 'playlists' || table === 'playlist_songs') {
          showLiveNotice('Playlists synced live');
        }
      }, 350);
    };

    const channel = client
      .channel('vybora-live-catalogue')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'songs' }, (payload) =>
        scheduleSync('songs', payload.eventType)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'albums' }, (payload) =>
        scheduleSync('albums', payload.eventType)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'artists' }, (payload) =>
        scheduleSync('artists', payload.eventType)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playlists' }, (payload) =>
        scheduleSync('playlists', payload.eventType)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playlist_songs' }, (payload) =>
        scheduleSync('playlist_songs', payload.eventType)
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeStatus('connected');
      });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      void client.removeChannel(channel);
    };
  }, [isAuthenticated, refreshLibrary, showLiveNotice, user]);

  const isFavorite = useCallback((songId: string) => favoriteIds.includes(songId), [favoriteIds]);

  const toggleFavorite = useCallback(
    async (songId: string) => {
      const exists = favoriteIds.includes(songId);
      const next = exists ? favoriteIds.filter((id) => id !== songId) : [songId, ...favoriteIds];
      setFavoriteIds(next);

      if (isSupabaseConfigured && supabase && user && !songId.startsWith('song-') && !songId.startsWith('ap-')) {
        if (exists) {
          await supabase.from('favorites').delete().eq('user_id', user.id).eq('song_id', songId);
        } else {
          await supabase.from('favorites').insert({ user_id: user.id, song_id: songId });
        }
      } else {
        persistLocal(STORAGE_KEYS.favorites, next);
      }
    },
    [favoriteIds, persistLocal, user]
  );

  const recordPlay = useCallback(
    async (songId: string) => {
      const entry: RecentlyPlayedEntry = { song_id: songId, played_at: new Date().toISOString() };
      const next = [entry, ...recentlyPlayed.filter((r) => r.song_id !== songId)].slice(0, 25);
      const nextHistory = [entry, ...playHistory].slice(0, 100);
      const nextCounts = { ...playCounts, [songId]: (playCounts[songId] ?? 0) + 1 };

      setRecentlyPlayed(next);
      setPlayHistory(nextHistory);
      setPlayCounts(nextCounts);
      setSongs((prev) =>
        prev.map((s) => (s.id === songId ? { ...s, play_count: nextCounts[songId] } : s))
      );

      persistLocal(STORAGE_KEYS.recent, next);
      persistLocal(STORAGE_KEYS.history, nextHistory);
      persistLocal(STORAGE_KEYS.playCounts, nextCounts);

      if (isSupabaseConfigured && supabase && user && !songId.startsWith('song-') && !songId.startsWith('ap-')) {
        await Promise.all([
          supabase.from('recently_played').insert({ user_id: user.id, song_id: songId }),
          supabase.rpc('increment_play_count', { target_song_id: songId }),
        ]);
      }
    },
    [persistLocal, playCounts, playHistory, recentlyPlayed, user]
  );

  const createPlaylist = useCallback(
    async (name: string, description: string, isShared: boolean) => {
      const trimmed = name.trim();
      if (!trimmed) return { playlist: null, error: 'Playlist name is required.' };

      const coverUrl = generateGradientArtwork(trimmed, isShared ? '#a855f7' : '#6366f1', '#140b29');

      if (isSupabaseConfigured && supabase && user) {
        const { data, error: insertError } = await supabase
          .from('playlists')
          .insert({
            name: trimmed,
            description: description.trim(),
            cover_url: coverUrl,
            owner_id: user.id,
            is_shared: isShared,
          })
          .select('*')
          .single();

        if (insertError) return { playlist: null, error: insertError.message };
        const created: Playlist = {
          id: data.id,
          name: data.name,
          description: data.description ?? '',
          cover_url: data.cover_url,
          owner_id: data.owner_id,
          owner_name: user.display_name,
          is_shared: data.is_shared,
          song_ids: [],
          member_ids: [],
          created_at: data.created_at,
          updated_at: data.updated_at,
        };
        setPlaylists((prev) => [created, ...prev]);
        return { playlist: created, error: null };
      }

      const now = new Date().toISOString();
      const created: Playlist = {
        id: createId('pl'),
        name: trimmed,
        description: description.trim(),
        cover_url: coverUrl,
        owner_id: user?.id ?? 'local-owner',
        owner_name: user?.display_name ?? 'Circle Owner',
        is_shared: isShared,
        song_ids: [],
        member_ids: [],
        created_at: now,
        updated_at: now,
      };
      const next = [created, ...playlists];
      setPlaylists(next);
      persistLocal(STORAGE_KEYS.playlists, next);
      return { playlist: created, error: null };
    },
    [persistLocal, playlists, user]
  );

  const renamePlaylist = useCallback(
    async (playlistId: string, name: string, description?: string, isShared?: boolean) => {
      const trimmed = name.trim();
      if (!trimmed) return { error: 'Playlist name is required.' };

      const updates: Record<string, unknown> = { name: trimmed };
      if (typeof description === 'string') updates.description = description.trim();
      if (typeof isShared === 'boolean') updates.is_shared = isShared;

      if (isSupabaseConfigured && supabase && user && !playlistId.startsWith('pl-')) {
        const { error: updateErr } = await supabase
          .from('playlists')
          .update(updates)
          .eq('id', playlistId);
        if (updateErr) return { error: updateErr.message };
      }

      const next = playlists.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              name: trimmed,
              description: typeof description === 'string' ? description.trim() : p.description,
              is_shared: typeof isShared === 'boolean' ? isShared : p.is_shared,
              updated_at: new Date().toISOString(),
            }
          : p
      );
      setPlaylists(next);
      persistLocal(STORAGE_KEYS.playlists, next);
      return { error: null };
    },
    [persistLocal, playlists, user]
  );

  const deletePlaylist = useCallback(
    async (playlistId: string) => {
      if (isSupabaseConfigured && supabase && user && !playlistId.startsWith('pl-')) {
        const { error: delErr } = await supabase.from('playlists').delete().eq('id', playlistId);
        if (delErr) return { error: delErr.message };
      }
      const next = playlists.filter((p) => p.id !== playlistId);
      setPlaylists(next);
      persistLocal(STORAGE_KEYS.playlists, next);
      return { error: null };
    },
    [persistLocal, playlists, user]
  );

  const addSongToPlaylist = useCallback(
    async (playlistId: string, songId: string) => {
      const target = playlists.find((p) => p.id === playlistId);
      if (!target) return { error: 'Playlist not found.' };
      if (target.song_ids.includes(songId)) return { error: null };

      if (isSupabaseConfigured && supabase && user && !playlistId.startsWith('pl-') && !songId.startsWith('song-') && !songId.startsWith('ap-')) {
        const { error: insErr } = await supabase.from('playlist_songs').insert({
          playlist_id: playlistId,
          song_id: songId,
          added_by: user.id,
          position: target.song_ids.length,
        });
        if (insErr) return { error: insErr.message };
      }

      const next = playlists.map((p) =>
        p.id === playlistId
          ? { ...p, song_ids: [...p.song_ids, songId], updated_at: new Date().toISOString() }
          : p
      );
      setPlaylists(next);
      persistLocal(STORAGE_KEYS.playlists, next);
      return { error: null };
    },
    [persistLocal, playlists, user]
  );

  const removeSongFromPlaylist = useCallback(
    async (playlistId: string, songId: string) => {
      if (isSupabaseConfigured && supabase && user && !playlistId.startsWith('pl-') && !songId.startsWith('song-') && !songId.startsWith('ap-')) {
        const { error: delErr } = await supabase
          .from('playlist_songs')
          .delete()
          .eq('playlist_id', playlistId)
          .eq('song_id', songId);
        if (delErr) return { error: delErr.message };
      }

      const next = playlists.map((p) =>
        p.id === playlistId
          ? {
              ...p,
              song_ids: p.song_ids.filter((id) => id !== songId),
              updated_at: new Date().toISOString(),
            }
          : p
      );
      setPlaylists(next);
      persistLocal(STORAGE_KEYS.playlists, next);
      return { error: null };
    },
    [persistLocal, playlists, user]
  );

  const uploadTrack = useCallback(
    async (input: UploadTrackInput) => {
      if (isApServerConfigured && serverUrl) {
        if (user?.role !== 'admin') {
          return { song: null, error: 'Only admins can upload tracks to AP Music Server.' };
        }
        if (!input.audio_file) {
          return { song: null, error: 'Select an audio file to upload to AP Music Server.' };
        }
        try {
          const result = await uploadToApServer(serverUrl, input.audio_file);
          await refreshLibrary({ silent: true });
          return { song: result.song, error: null };
        } catch (err) {
          return {
            song: null,
            error: err instanceof Error ? err.message : 'AP Music Server upload failed.',
          };
        }
      }

      if (user?.role !== 'admin') {
        return { song: null, error: 'Only admins can upload tracks to the catalogue.' };
      }
      if (!input.title.trim() || !input.artist_name.trim()) {
        return { song: null, error: 'Song title and artist name are required.' };
      }
      if (input.audio_file) {
        const audioErr = validateAudioFile(input.audio_file);
        if (audioErr) return { song: null, error: audioErr };
      }
      if (input.artwork_file) {
        const imgErr = validateImageFile(input.artwork_file);
        if (imgErr) return { song: null, error: imgErr };
      }

      let finalAudioUrl = input.audio_url?.trim() || '';
      let finalArtworkUrl =
        input.artwork_url?.trim() ||
        generateGradientArtwork(input.title, '#7c3aed', '#1e1b4b');
      let storagePath: string | null = null;

      if (isSupabaseConfigured && supabase) {
        try {
          if (input.audio_file) {
            const path = `${Date.now()}_${sanitizeFilename(input.audio_file.name)}`;
            const { error: upErr } = await supabase.storage
              .from('audio')
              .upload(path, input.audio_file, { contentType: input.audio_file.type, upsert: false });
            if (upErr) return { song: null, error: upErr.message };
            const { data } = supabase.storage.from('audio').getPublicUrl(path);
            finalAudioUrl = data.publicUrl;
            storagePath = path;
          }
          if (!finalAudioUrl) {
            return { song: null, error: 'Provide an audio file or a valid licensed audio URL.' };
          }
          if (input.artwork_file) {
            const artPath = `${Date.now()}_${sanitizeFilename(input.artwork_file.name)}`;
            const { error: artErr } = await supabase.storage
              .from('artwork')
              .upload(artPath, input.artwork_file, { contentType: input.artwork_file.type, upsert: false });
            if (artErr) return { song: null, error: artErr.message };
            const { data } = supabase.storage.from('artwork').getPublicUrl(artPath);
            finalArtworkUrl = data.publicUrl;
          }

          // Upsert artist
          const { data: artistRow, error: artistErr } = await supabase
            .from('artists')
            .upsert({ name: input.artist_name.trim() }, { onConflict: 'name' })
            .select('*')
            .single();
          if (artistErr) return { song: null, error: artistErr.message };

          // Optional album upsert
          let albumId: string | null = null;
          if (input.album_title.trim()) {
            const { data: albumRow } = await supabase
              .from('albums')
              .upsert(
                {
                  title: input.album_title.trim(),
                  artist_id: artistRow.id,
                  artwork_url: finalArtworkUrl,
                  genre: input.genre.trim() || 'Electronic',
                },
                { onConflict: 'title,artist_id' }
              )
              .select('*')
              .single();
            albumId = albumRow?.id ?? null;
          }

          const { data: songRow, error: songErr } = await supabase
            .from('songs')
            .insert({
              title: input.title.trim(),
              artist_id: artistRow.id,
              album_id: albumId,
              artwork_url: finalArtworkUrl,
              audio_url: finalAudioUrl,
              storage_path: storagePath,
              duration_seconds: Math.round(input.duration_seconds ?? 0),
              genre: input.genre.trim() || 'Electronic',
              license_type: input.license_type,
              license_source: input.license_source.trim(),
              attribution: input.attribution.trim(),
              uploaded_by: user.id,
            })
            .select('*')
            .single();

          if (songErr) return { song: null, error: songErr.message };

          const newSong: Song = {
            id: songRow.id,
            title: songRow.title,
            artist_id: artistRow.id,
            artist_name: artistRow.name,
            album_id: albumId,
            album_title: input.album_title.trim() || 'Single',
            artwork_url: finalArtworkUrl,
            audio_url: finalAudioUrl,
            storage_path: storagePath,
            duration_seconds: songRow.duration_seconds,
            genre: songRow.genre,
            license_type: songRow.license_type,
            license_source: songRow.license_source,
            attribution: songRow.attribution,
            play_count: 0,
            uploaded_by: user.id,
            created_at: songRow.created_at,
          };
          setSongs((prev) => [newSong, ...prev]);
          return { song: newSong, error: null };
        } catch (err) {
          return { song: null, error: err instanceof Error ? err.message : 'Upload failed.' };
        }
      }

      // Local preview upload using Blob Object URL so the audio actually plays in-browser
      if (input.audio_file) {
        finalAudioUrl = URL.createObjectURL(input.audio_file);
      }
      if (!finalAudioUrl) {
        return { song: null, error: 'Please select an audio file (MP3, WAV, OGG, FLAC, M4A) or paste a valid audio URL.' };
      }
      if (input.artwork_file) {
        finalArtworkUrl = URL.createObjectURL(input.artwork_file);
      }

      const newSong: Song = {
        id: createId('custom'),
        title: input.title.trim(),
        artist_id: createId('artist'),
        artist_name: input.artist_name.trim(),
        album_id: null,
        album_title: input.album_title.trim() || 'Single',
        artwork_url: finalArtworkUrl,
        audio_url: finalAudioUrl,
        duration_seconds: Math.round(input.duration_seconds ?? 0),
        genre: input.genre.trim() || 'Electronic',
        license_type: input.license_type,
        license_source: input.license_source.trim() || 'User Upload',
        attribution: input.attribution.trim(),
        play_count: 0,
        uploaded_by: user?.id ?? 'local-owner',
        created_at: new Date().toISOString(),
      };
      setSongs((prev) => [newSong, ...prev]);
      return { song: newSong, error: null };
    },
    [isApServerConfigured, refreshLibrary, serverUrl, user]
  );

  const updateSong = useCallback(
    async (
      songId: string,
      updates: Partial<Pick<Song, 'title' | 'genre' | 'license_type' | 'license_source' | 'attribution'>>
    ) => {
      if (user?.role !== 'admin') return { error: 'Admin permission required.' };
      if (isSupabaseConfigured && supabase && !songId.startsWith('song-') && !songId.startsWith('custom-')) {
        const { error: updErr } = await supabase.from('songs').update(updates).eq('id', songId);
        if (updErr) return { error: updErr.message };
      }
      setSongs((prev) => prev.map((s) => (s.id === songId ? { ...s, ...updates } : s)));
      return { error: null };
    },
    [user]
  );

  const deleteSong = useCallback(
    async (songId: string) => {
      if (user?.role !== 'admin') return { error: 'Admin permission required.' };
      const target = songs.find((s) => s.id === songId);
      if (isSupabaseConfigured && supabase && !songId.startsWith('song-') && !songId.startsWith('custom-')) {
        const { error: delErr } = await supabase.from('songs').delete().eq('id', songId);
        if (delErr) return { error: delErr.message };
        if (target?.storage_path) {
          await supabase.storage.from('audio').remove([target.storage_path]);
        }
      }
      setSongs((prev) => prev.filter((s) => s.id !== songId));
      return { error: null };
    },
    [songs, user]
  );

  const searchCatalogue = useCallback(
    (query: string) => {
      const q = query.trim().toLowerCase();
      if (!q) return { songs, artists, albums, playlists };
      return {
        songs: songs.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.artist_name.toLowerCase().includes(q) ||
            s.album_title.toLowerCase().includes(q) ||
            s.genre.toLowerCase().includes(q)
        ),
        artists: artists.filter(
          (a) => a.name.toLowerCase().includes(q) || a.bio.toLowerCase().includes(q)
        ),
        albums: albums.filter(
          (al) =>
            al.title.toLowerCase().includes(q) ||
            (al.artist_name ?? '').toLowerCase().includes(q) ||
            al.genre.toLowerCase().includes(q)
        ),
        playlists: playlists.filter(
          (p) =>
            p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
        ),
      };
    },
    [albums, artists, playlists, songs]
  );

  const mostPlayedSongs = useMemo(
    () =>
      [...songs]
        .filter((s) => (playCounts[s.id] ?? s.play_count) > 0)
        .sort((a, b) => (playCounts[b.id] ?? b.play_count) - (playCounts[a.id] ?? a.play_count)),
    [playCounts, songs]
  );

  const value = useMemo<LibraryContextValue>(
    () => ({
      songs,
      artists,
      albums,
      playlists,
      favoriteIds,
      recentlyPlayed,
      playHistory,
      mostPlayedSongs,
      isLoading,
      error,
      realtimeStatus,
      liveNotice,
      clearLiveNotice,
      isFavorite,
      toggleFavorite,
      recordPlay,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addSongToPlaylist,
      removeSongFromPlaylist,
      uploadTrack,
      updateSong,
      deleteSong,
      searchCatalogue,
      refreshLibrary,
    }),
    [
      songs,
      artists,
      albums,
      playlists,
      favoriteIds,
      recentlyPlayed,
      playHistory,
      mostPlayedSongs,
      isLoading,
      error,
      realtimeStatus,
      liveNotice,
      clearLiveNotice,
      isFavorite,
      toggleFavorite,
      recordPlay,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addSongToPlaylist,
      removeSongFromPlaylist,
      uploadTrack,
      updateSong,
      deleteSong,
      searchCatalogue,
      refreshLibrary,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
};

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used inside LibraryProvider');
  return ctx;
}
