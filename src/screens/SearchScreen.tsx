import React, { useMemo, useState } from 'react';
import { Disc3, Search, Users, X } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';

export const SearchScreen: React.FC = () => {
  const { searchCatalogue, songs } = useLibrary();
  const { playSong } = usePlayer();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'songs' | 'artists' | 'albums' | 'playlists'>('all');

  const results = useMemo(() => searchCatalogue(query), [query, searchCatalogue]);

  const totalCount =
    results.songs.length +
    results.artists.length +
    results.albums.length +
    results.playlists.length;

  return (
    <div className="space-y-6 animate-vyb-fade pb-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
          Search
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Find songs, artists, albums, and shared playlists across your VYBORA library.
        </p>
      </div>

      {/* Search Input */}
      <div className="relative max-w-2xl">
        <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search songs, artists, albums, genres..."
          className="w-full rounded-2xl border border-white/10 bg-[#0b0b12] pl-12 pr-10 py-3.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-violet-500 transition"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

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

      {totalCount === 0 && (
        <div className="rounded-3xl border border-white/8 bg-[#0b0b12] py-14 text-center">
          <p className="text-base font-semibold text-white">No results for “{query}”</p>
          <p className="mt-1 text-xs text-zinc-400">Try a different keyword or browse by genre.</p>
        </div>
      )}

      {(filter === 'all' || filter === 'songs') && results.songs.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-bold text-white">Songs ({results.songs.length})</h2>
          <div className="rounded-2xl border border-white/8 bg-[#0b0b12] p-2">
            {results.songs.map((song, idx) => (
              <SongRow key={song.id} song={song} index={idx} queueContext={results.songs} />
            ))}
          </div>
        </section>
      )}

      {(filter === 'all' || filter === 'artists') && results.artists.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-bold text-white">Artists ({results.artists.length})</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {results.artists.map((artist) => (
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
                <p className="mt-0.5 text-[11px] text-zinc-400 line-clamp-2">{artist.bio}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {(filter === 'all' || filter === 'albums') && results.albums.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-bold text-white">Albums ({results.albums.length})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {results.albums.map((album) => {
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

      {(filter === 'all' || filter === 'playlists') && results.playlists.length > 0 && (
        <section>
          <h2 className="mb-3 text-base font-bold text-white">Playlists ({results.playlists.length})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {results.playlists.map((pl) => (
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
