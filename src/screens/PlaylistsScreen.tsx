import React, { useState } from 'react';
import { Globe, Lock, Pencil, Play, Plus, Trash2, Users } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { useLibrary } from '@/context/LibraryContext';
import { usePlayer } from '@/context/PlayerContext';

export const PlaylistsScreen: React.FC = () => {
  const {
    playlists,
    songs,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    removeSongFromPlaylist,
  } = useLibrary();
  const { playSong } = usePlayer();

  const [selectedId, setSelectedId] = useState<string | null>(playlists[0]?.id ?? null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isShared, setIsShared] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const selected = playlists.find((p) => p.id === selectedId) ?? playlists[0] ?? null;
  const selectedSongs = selected
    ? selected.song_ids
        .map((id) => songs.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
    : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await createPlaylist(name, description, isShared);
    if (res.error) {
      setFormError(res.error);
      return;
    }
    setName('');
    setDescription('');
    setIsShared(false);
    setCreating(false);
    if (res.playlist) setSelectedId(res.playlist.id);
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setFormError(null);
    const res = await renamePlaylist(selected.id, name, description, isShared);
    if (res.error) {
      setFormError(res.error);
      return;
    }
    setEditing(false);
  };

  const handleDelete = async (id: string) => {
    await deletePlaylist(id);
    if (selectedId === id) {
      const remaining = playlists.filter((p) => p.id !== id);
      setSelectedId(remaining[0]?.id ?? null);
    }
  };

  return (
    <div className="space-y-6 animate-vyb-fade pb-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Playlists
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Create personal collections or share collaborative playlists with friends.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreating(true);
            setEditing(false);
            setName('');
            setDescription('');
            setIsShared(false);
            setFormError(null);
          }}
          className="inline-flex items-center gap-2 rounded-full vyb-accent-gradient px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_20px_var(--vyb-accent-glow)] hover:brightness-110 transition"
        >
          <Plus className="h-4 w-4" />
          New Playlist
        </button>
      </div>

      {/* Create / Edit Form */}
      {(creating || editing) && (
        <form
          onSubmit={creating ? handleCreate : handleRename}
          className="rounded-2xl border border-violet-500/30 bg-[#0b0b12] p-5 space-y-4 max-w-xl"
        >
          <h2 className="text-sm font-bold text-white">
            {creating ? 'Create New Playlist' : 'Edit Playlist'}
          </h2>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Playlist name"
            className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-violet-500"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description (optional)"
            rows={2}
            className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-violet-500"
          />
          <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isShared}
              onChange={(e) => setIsShared(e.target.checked)}
              className="accent-violet-600 h-4 w-4 rounded"
            />
            Share this playlist with friends in your private circle
          </label>
          {formError && <p className="text-xs text-red-300">{formError}</p>}
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
            >
              {creating ? 'Create' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setEditing(false);
              }}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs text-zinc-300 hover:bg-white/[0.05] transition"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-2.5">
          {playlists.map((pl) => {
            const active = selected?.id === pl.id;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => setSelectedId(pl.id)}
                className={`w-full flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                  active
                    ? 'border-violet-500/50 bg-violet-500/12'
                    : 'border-white/8 bg-[#0b0b12] hover:bg-[#12111d]'
                }`}
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                  {pl.cover_url && (
                    <img src={pl.cover_url} alt={pl.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{pl.name}</p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
                    {pl.is_shared ? (
                      <Users className="h-3 w-3 text-violet-400" />
                    ) : (
                      <Lock className="h-3 w-3 text-zinc-500" />
                    )}
                    {pl.song_ids.length} songs • {pl.is_shared ? 'Shared' : 'Private'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Detail Pane */}
        <div className="lg:col-span-8">
          {selected ? (
            <div className="rounded-3xl border border-white/8 bg-[#0b0b12] p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/10">
                <div className="flex items-center gap-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-zinc-900 shadow-xl">
                    {selected.cover_url && (
                      <img src={selected.cover_url} alt={selected.name} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-violet-300">
                      {selected.is_shared ? (
                        <>
                          <Globe className="h-3 w-3" /> Shared Playlist
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" /> Personal Playlist
                        </>
                      )}
                    </span>
                    <h2 className="mt-1.5 text-2xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                      {selected.name}
                    </h2>
                    {selected.description && (
                      <p className="mt-0.5 text-xs text-zinc-400">{selected.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedSongs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void playSong(selectedSongs[0], selectedSongs)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:scale-105 transition"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Play
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(true);
                      setCreating(false);
                      setName(selected.name);
                      setDescription(selected.description);
                      setIsShared(selected.is_shared);
                    }}
                    aria-label="Edit playlist"
                    className="rounded-full border border-white/10 p-2 text-zinc-300 hover:bg-white/[0.08] transition"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(selected.id)}
                    aria-label="Delete playlist"
                    className="rounded-full border border-white/10 p-2 text-zinc-300 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-1">
                {selectedSongs.length === 0 ? (
                  <p className="py-10 text-center text-sm text-zinc-400">
                    No tracks yet. Click the <strong className="text-zinc-200">+</strong> icon next to any song in Home or Library to add it here.
                  </p>
                ) : (
                  selectedSongs.map((song, idx) => (
                    <SongRow
                      key={song.id}
                      song={song}
                      index={idx}
                      queueContext={selectedSongs}
                      onRemoveFromPlaylist={() => void removeSongFromPlaylist(selected.id, song.id)}
                    />
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-white/8 bg-[#0b0b12] py-16 text-center text-sm text-zinc-400">
              Create your first playlist to start organizing music.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
