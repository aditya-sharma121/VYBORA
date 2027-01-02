import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Disc3, Loader2, Search, Trash2, Users, X } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';
import { useServer } from '@/context/ServerContext';
import { searchServerSongs } from '@/lib/apMusicApi';
import type { Song } from '@/types/music';

const SEARCH_HISTORY_KEY = 'vybora_search_history_v1';

function readSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export const SearchScreen: React.FC = () => {
  const { searchCatalogue, songs } = useLibrary();
  const { playSong } = usePlayer();
  const { serverUrl, isConfigured: isApConfigured, connectionStatus } = useServer();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'songs' | 'artists' | 'albums' | 'playlists'>('all');
  const [history, setHistory] = useState<string[]>(readSearchHistory);
  const [remoteSongs, setRemoteSongs] = useState<Song[] | null>(null);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const saveSearchTerm = (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    const next = [clean, ...history.filter((h) => h.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
    setHistory(next);
    try {
      localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(SEARCH_HISTORY_KEY);
    } catch {
      // ignore
    }
  };

  // Search the cached catalogue synchronously first; a remote request is only
  // needed when the local cache has no matching songs.
  const localResults = useMemo(() => searchCatalogue(query), [query, searchCatalogue]);

  // On 3G, avoid sending a request for every keystroke. Cancel obsolete requests
  // so a slow response cannot waste bandwidth or overwrite a newer search.
  useEffect(() => {
    const trimmed = query.trim();
    if (!isApConfigured || !serverUrl || !trimmed || localResults.songs.length > 0 || connectionStatus !== 'online') {
      setRemoteSongs(null);
      setSearchingRemote(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    setRemoteSongs(null);
    setSearchingRemote(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const found = await searchServerSongs(serverUrl, trimmed, fetch, controller.signal);
        if (!controller.signal.aborted) {
          setRemoteSongs(found);
          saveSearchTerm(trimmed);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setSearchError(err instanceof Error ? err.message : 'Backend search failed.');
          setRemoteSongs(null);
        }
      } finally {
        if (!controller.signal.aborted) setSearchingRemote(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionStatus, isApConfigured, localResults.songs.length, query, serverUrl]);
  const displaySongs = isApConfigured && query.trim() && remoteSongs !== null ? remoteSongs : localResults.songs;

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const candidates = new Set<string>();
    for (const song of songs) {
      if (song.title && (!q || song.title.toLowerCase().includes(q))) candidates.add(song.title);
      if (song.artist_name && song.artist_name !== 'Unknown Artist' && (!q || song.artist_name.toLowerCase().includes(q))) {
        candidates.add(song.artist_name);
      }
      if (song.album_title && song.album_title !== 'Unknown Album' && (!q || song.album_title.toLowerCase().includes(q))) {
        candidates.add(song.album_title);
      }
      if (candidates.size >= 6) break;
    }
    return Array.from(candidates).filter((c) => c.toLowerCase() !== q);
  }, [query, songs]);

  const totalCount =
    displaySongs.length +
    localResults.artists.length +
    localResults.albums.length +
    localResults.playlists.length;

  return (
    <div className="space-y-6 animate-vyb-fade pb-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
          Search
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          {isApConfigured
            ? `Search songs, artists, and albums directly on AP Music Server (${connectionStatus}).`
            : 'Find songs, artists, albums, and shared playlists across your VYBORA library.'}
        </p>
      </div>

      {/* Search Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveSearchTerm(query);
        }}
        className="relative max-w-2xl"
      >
        <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search songs, artists, albums..."
          className="w-full rounded-2xl border border-white/10 bg-[#0b0b12] pl-12 pr-10 py-3.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-violet-500 transition"
        />
        {searchingRemote ? (
          <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-violet-400" />
        ) : (
          query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )
        )}
      </form>

      {/* Search History & Real Suggestions */}
      {history.length > 0 && !query.trim() && (
        <div className="space-y-2">
          <div className="flex items-center justify-between max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
              <Clock className="h-3.5 w-3.5" />
              Recent Searches
            </span>
            <button
              type="button"
              onClick={clearHistory}
              className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-red-300 transition"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {history.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-zinc-300 hover:border-violet-500/40 hover:text-white transition"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-zinc-500">Suggestions:</span>
          {suggestions.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setQuery(item);
                saveSearchTerm(item);
              }}
              className="rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-[11px] text-violet-200 hover:bg-violet-500/20 transition"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'songs', 'artists', 'albums', 'playlists'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
              filter === item
                ? 'bg-violet-600 text-white'
                : 'border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {searchError && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {searchError}
        </div>
      )}

      {!searchingRemote && totalCount === 0 && (
        <div className="rounded-3xl border border-white/8 bg-[#0b0b12] py-14 text-center">
          <p className="text-base font-semibold text-white">
            {query.trim() ? `No results for “${query}”` : 'Library is empty'}
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            {query.trim()
              ? 'Try another song title, artist, or album.'
              : 'Connect AP Music Server or add tracks to search.'}
          </p>
        </div>
      )}

      {(filter === 'all' || filter === 'songs') && displaySongs.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-bold text-white">Songs ({displaySongs.length})</h2>
          <div className="rounded-2xl border border-white/8 bg-[#0b0b12] p-2">
            {displaySongs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx} queueContext={displaySongs} />
            ))}
          </div>
        </section>
      )}

      {(filter === 'all' || filter === 'artists') && localResults.artists.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-bold text-white">Artists ({localResults.artists.length})</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {localResults.artists.map((artist) => (
              <div
                key={artist.id}
                className="flex flex-col items-center rounded-2xl border border-white/8 bg-[#0b0b12] p-4 text-center"
              >
                {artist.avatar_url && (
                  <img
                    src={artist.avatar_url}
                    alt={artist.name}
                    className="h-16 w-16 rounded-full object-cover border border-violet-500/30"
                  />
                )}
                <p className="mt-2.5 text-sm font-semibold text-white">{artist.name}</p>
                {artist.bio && (
                  <p className="mt-0.5 text-[11px] text-zinc-400 line-clamp-2">{artist.bio}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {(filter === 'all' || filter === 'albums') && localResults.albums.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-bold text-white">Albums ({localResults.albums.length})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {localResults.albums.map((album) => {
              const albumSongs = songs.filter((s) => s.album_id === album.id);
              return (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => {
                    if (albumSongs.length > 0) void playSong(albumSongs[0], albumSongs);
                  }}
                  className="flex items-center gap-3.5 rounded-2xl border border-white/8 bg-[#0b0b12] p-3 text-left hover:border-violet-500/30 transition"
                >
                  <div className="h-14 w-14 overflow-hidden rounded-xl bg-zinc-900 shrink-0">
                    {album.artwork_url ? (
                      <img src={album.artwork_url} alt={album.title} className="h-full w-full object-cover" />
                    ) : (
                      <Disc3 className="m-auto h-7 w-7 text-violet-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{album.title}</p>
                    <p className="truncate text-xs text-zinc-400">{album.artist_name}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {(filter === 'all' || filter === 'playlists') && localResults.playlists.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-bold text-white">Playlists ({localResults.playlists.length})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {localResults.playlists.map((pl) => (
              <div
                key={pl.id}
                className="flex items-center gap-3.5 rounded-2xl border border-white/8 bg-[#0b0b12] p-3"
              >
                <div className="h-14 w-14 overflow-hidden rounded-xl bg-zinc-900 shrink-0">
                  {pl.cover_url && (
                    <img src={pl.cover_url} alt={pl.name} className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{pl.name}</p>
                  <p className="flex items-center gap-1 text-xs text-zinc-400">
                    {pl.is_shared && <Users className="h-3 w-3 text-violet-400" />}
                    {pl.song_ids.length} songs
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
