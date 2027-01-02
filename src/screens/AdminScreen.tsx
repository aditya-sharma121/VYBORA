import React, { useState } from 'react';
import { CheckCircle2, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLibrary } from '@/context/LibraryContext';
import { useServer } from '@/context/ServerContext';
import { uploadToApServer } from '@/lib/apMusicApi';
import { formatTime } from '@/lib/utils';
import type { LicenseType } from '@/types/music';

const LICENSE_TYPES: LicenseType[] = [
  'CC0',
  'CC-BY',
  'CC-BY-SA',
  'Royalty-Free',
  'Original',
  'Authorized',
];

export const AdminScreen: React.FC = () => {
  const { user } = useAuth();
  const { songs, uploadTrack, deleteSong, refreshLibrary } = useLibrary();
  const { serverUrl, isConfigured: isApConfigured, connectionStatus } = useServer();

  const [apFile, setApFile] = useState<File | null>(null);
  const [apUploading, setApUploading] = useState(false);
  const [apMessage, setApMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [albumTitle, setAlbumTitle] = useState('');
  const [genre, setGenre] = useState('Electronic');
  const [licenseType, setLicenseType] = useState<LicenseType>('CC0');
  const [licenseSource, setLicenseSource] = useState('');
  const [attribution, setAttribution] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (user?.role !== 'admin') {
    return (
      <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 p-8 text-center max-w-lg mx-auto mt-10">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
        <h2 className="mt-3 text-lg font-bold text-white">Admin Access Required</h2>
        <p className="mt-1 text-xs text-amber-100/80">
          Only the VYBORA application owner (<code className="rounded bg-black/40 px-1">role = 'admin'</code>) can upload licensed audio and manage the catalogue.
        </p>
      </div>
    );
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setUploading(true);
    try {
      const res = await uploadTrack({
        title,
        artist_name: artistName,
        album_title: albumTitle,
        genre,
        license_type: licenseType,
        license_source: licenseSource,
        attribution,
        audio_file: audioFile,
        artwork_file: artworkFile,
        audio_url: audioUrl,
      });
      if (res.error) {
        setMessage({ type: 'err', text: res.error });
      } else {
        setMessage({ type: 'ok', text: `Uploaded "${title}" to the VYBORA catalogue.` });
        setTitle('');
        setArtistName('');
        setAlbumTitle('');
        setLicenseSource('');
        setAttribution('');
        setAudioFile(null);
        setArtworkFile(null);
        setAudioUrl('');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 animate-vyb-fade pb-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
          Admin Music Studio
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Upload CC0, royalty-free, Creative Commons, or original tracks you have rights to distribute.
        </p>
      </div>

      {isApConfigured && (
        <section className="rounded-3xl border border-violet-500/25 bg-[#0b0b12] p-6 space-y-4 max-w-3xl">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">Upload to AP Music Server (POST /api/upload)</h2>
            <span className="text-xs text-zinc-400">Status: {connectionStatus}</span>
          </div>
          <p className="text-xs text-zinc-400">
            AP Auto Music Sync already monitors <code className="rounded bg-black/40 px-1">/sdcard/Download</code> on your tablet every 5s. Use this optional uploader to send MP3, M4A, AAC, WAV, FLAC, OGG, or OPUS files (up to 100 MB) directly to <code className="rounded bg-black/40 px-1">{serverUrl}</code>.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <label className="flex-1 flex items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/30 px-4 py-3 text-xs text-zinc-200 cursor-pointer hover:border-violet-500/50 transition">
              <span>{apFile ? apFile.name : 'Choose audio file (max 100 MB)'}</span>
              <input
                type="file"
                accept=".mp3,.m4a,.aac,.wav,.flac,.ogg,.opus,audio/*"
                onChange={(e) => setApFile(e.target.files?.[0] ?? null)}
                className="hidden"
              />
            </label>
            <button
              type="button"
              disabled={!apFile || apUploading || connectionStatus !== 'online'}
              onClick={async () => {
                if (!apFile) return;
                setApUploading(true);
                setApMessage(null);
                try {
                  await uploadToApServer(serverUrl, apFile);
                  await refreshLibrary({ silent: true });
                  setApMessage({ type: 'ok', text: `Uploaded "${apFile.name}" to AP Music Server.` });
                  setApFile(null);
                } catch (err) {
                  setApMessage({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Upload failed.',
                  });
                } finally {
                  setApUploading(false);
                }
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50 transition"
            >
              <UploadCloud className="h-4 w-4" />
              {apUploading ? 'Uploading...' : 'Upload File'}
            </button>
          </div>
          {apMessage && (
            <p className={`text-xs ${apMessage.type === 'ok' ? 'text-emerald-400' : 'text-red-300'}`}>
              {apMessage.text}
            </p>
          )}
        </section>
      )}

      <form
        onSubmit={handleUpload}
        className="rounded-3xl border border-white/10 bg-[#0b0b12] p-6 space-y-4 max-w-3xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">Song Title *</span>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Track title"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">Artist Name *</span>
            <input
              required
              type="text"
              value={artistName}
              onChange={(e) => setArtistName(e.target.value)}
              placeholder="Artist or composer"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">Album Title</span>
            <input
              type="text"
              value={albumTitle}
              onChange={(e) => setAlbumTitle(e.target.value)}
              placeholder="Optional album name"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">Genre</span>
            <input
              type="text"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">License Type *</span>
            <select
              value={licenseType}
              onChange={(e) => setLicenseType(e.target.value as LicenseType)}
              className="w-full rounded-xl border border-white/10 bg-[#0b0b12] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            >
              {LICENSE_TYPES.map((lt) => (
                <option key={lt} value={lt}>{lt}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-zinc-400">License Source / URL</span>
            <input
              type="text"
              value={licenseSource}
              onChange={(e) => setLicenseSource(e.target.value)}
              placeholder="e.g. FreePD / Original recording"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">Attribution Notes</span>
          <input
            type="text"
            value={attribution}
            onChange={(e) => setAttribution(e.target.value)}
            placeholder="Required credit or creator note"
            className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/30 p-4 text-center cursor-pointer hover:border-violet-500/50 transition">
            <UploadCloud className="h-6 w-6 text-violet-400" />
            <span className="mt-1.5 text-xs font-medium text-zinc-200">
              {audioFile ? audioFile.name : 'Select Audio File (MP3/WAV/FLAC/OGG)'}
            </span>
            <span className="text-[10px] text-zinc-500">Max 50 MB</span>
            <input
              type="file"
              accept="audio/*"
              onChange={(e) => setAudioFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>

          <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/30 p-4 text-center cursor-pointer hover:border-violet-500/50 transition">
            <UploadCloud className="h-6 w-6 text-violet-400" />
            <span className="mt-1.5 text-xs font-medium text-zinc-200">
              {artworkFile ? artworkFile.name : 'Select Album Artwork (JPEG/PNG/WebP)'}
            </span>
            <span className="text-[10px] text-zinc-500">Max 5 MB</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setArtworkFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-xs text-zinc-400">Or Paste Direct Licensed Audio URL</span>
          <input
            type="url"
            value={audioUrl}
            onChange={(e) => setAudioUrl(e.target.value)}
            placeholder="https://example.com/licensed-track.mp3"
            className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
          />
        </label>

        {message && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              message.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-red-500/30 bg-red-500/10 text-red-200'
            }`}
          >
            {message.type === 'ok' && <CheckCircle2 className="h-4 w-4" />}
            <span>{message.text}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={uploading}
          className="inline-flex items-center gap-2 rounded-xl vyb-accent-gradient px-6 py-3 text-xs font-semibold text-white shadow-[0_0_24px_var(--vyb-accent-glow)] hover:brightness-110 disabled:opacity-60 transition"
        >
          <UploadCloud className="h-4 w-4" />
          {uploading ? 'Uploading...' : 'Add Track to Catalogue'}
        </button>
      </form>

      {/* Catalogue Table */}
      <section className="rounded-3xl border border-white/8 bg-[#0b0b12] p-5">
        <h2 className="mb-3 text-sm font-bold text-white">Catalogue Entries ({songs.length})</h2>
        <div className="space-y-2">
          {songs.map((song) => (
            <div
              key={song.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-3.5 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{song.title}</p>
                <p className="truncate text-xs text-zinc-400">
                  {song.artist_name} • {song.license_type} • {formatTime(song.duration_seconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void deleteSong(song.id)}
                aria-label={`Delete ${song.title}`}
                className="rounded-lg p-2 text-zinc-500 hover:bg-red-500/10 hover:text-red-300 transition"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
