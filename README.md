# VYBORA — Feel Every Beat.

A premium, private, cross-platform music streaming application built for a small circle of 2–4 friends.

- **Android smartphone** — Capacitor + native Android Media3 / ExoPlayer `MediaSessionService`
- **Windows laptop / desktop browser** — Responsive React + TypeScript web application
- **Installable Desktop PWA** — Web app manifest + offline app-shell service worker

---

## Key Features

- **AMOLED Dark UI**: Deep `#050508` black surfaces with customizable violet, amethyst, indigo, and orchid accents.
- **Real Audio Playback Engine**: Single shared HTML5 `<audio>` instance on web (no duplicate audio), Media Session API controls, keyboard shortcuts (`Space`, `Shift+Left/Right`, `M`), seek bar, volume/mute, shuffle, repeat (`off`/`all`/`one`), and live queue management.
- **Native Android Media3 Bridge**: Kotlin `VyboraPlaybackService` (`MediaSessionService` + `ExoPlayer`) and `VyboraMediaPlugin` Capacitor plugin for background playback, notification controls, lock-screen metadata, and audio focus handling.
- **100% Legal Seed Catalogue**: Includes 6 original CC0 procedural stereo WAV demo tracks generated locally in-browser so playback works immediately with zero copyrighted content or broken external URLs.
- **Supabase Backend & RLS**: PostgreSQL schema with `profiles`, `artists`, `albums`, `songs`, `playlists`, `playlist_songs`, `playlist_members`, `favorites`, and `recently_played`, protected by strict Row Level Security policies and Storage bucket policies.
- **Personal & Shared Playlists**: Create, rename, delete, share/unshare, add and remove songs.
- **Restricted Admin Studio**: Only `profiles.role = 'admin'` users can upload licensed audio, album artwork, license metadata, and manage catalogue entries.
- **Offline App-Shell PWA**: Installable on Windows/macOS/Android browsers via `manifest.webmanifest` and `sw.js`.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and add your Supabase credentials:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
```
> **Security:** Never put a Supabase `service_role` key in frontend code or commit `.env`.
> If `.env` is not configured yet, VYBORA automatically runs in **Local Preview Mode** with built-in CC0 demo tracks and browser-local playlists.

### 3. Run Database Migrations (Supabase)
In **Supabase Dashboard → SQL Editor**, run:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_storage_policies.sql`

Then promote your owner account to admin:
```sql
update public.profiles set role = 'admin' where email = 'you@example.com';
```

See [supabase/SETUP.md](supabase/SETUP.md) for full backend setup instructions.

### 4. Development & Verification Commands
```bash
npm run dev        # Start local dev server (http://localhost:5173)
npm run typecheck  # TypeScript check
npm test           # Run Vitest unit tests
npm run build      # Production build (dist/)
npm run preview    # Preview production build
```

---

## Android Build (Capacitor + Media3)

```bash
npm run build
npx cap add android   # First time only
npx cap sync android
npx cap open android  # Opens in Android Studio to build Debug / Release APK
```

To enable native background playback on Android, ensure Android Studio / Android SDK is installed locally, sync the native `VyboraPlaybackService` and `VyboraMediaPlugin` Kotlin files included in `android-native-media3/` (and copied into `android/` once generated), and test on a physical Android device before claiming background playback verified.

---

## Web Deployment (Vercel)

1. Import `https://github.com/aditya-sharma121/VYBORA` in [Vercel](https://vercel.com).
2. Add environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. `vercel.json` is pre-configured for SPA routing, service worker headers, and security headers.
4. Deploy.

---

## Licensing Policy

VYBORA strictly supports:
- CC0 / public domain music
- Creative Commons tracks with compatible attribution
- Royalty-free licensed audio
- Original tracks created or authorized by the uploader

Do **not** scrape Spotify, YouTube, JioSaavn, or upload copyrighted commercial tracks without permission.
