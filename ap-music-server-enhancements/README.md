# AP Music Server — Fastify 5 + `node:sqlite` Enhancements

Reference helpers for your Termux-hosted **AP Music Server** (Node.js 24, Fastify 5, `node:sqlite`, `@fastify/cors`, `@fastify/multipart`).

> **Important:** These files live in the VYBORA repository as an optional reference module. They are **not** automatically applied to your tablet's Termux server — copy and wire them into your Termux server folder when ready.

## What These Helpers Add (Preserving Existing DB & Endpoints)
- `GET /api/status` & `GET /api/health`
- `GET /api/songs` (`?q=`, plus optional `?limit=&offset=` pagination)
- `GET /api/stream/:id` (`206 Partial Content` HTTP Range streaming for seeking, accurate `Content-Length`, proper audio MIME types)
- `GET /api/artwork/:id` (serves embedded cover art extracted from ID3/MP4/FLAC tags)
- `POST /api/upload` (SHA-256 duplicate detection + `music-metadata` extraction)

## Step-by-Step Setup in Termux

1. Install `music-metadata` in your Termux AP Music Server directory:
   ```bash
   npm install music-metadata
   ```
2. Copy `streamAndMetadata.mjs` into your Termux AP Music Server folder.
3. Keep the existing AP Music Server columns `filename`, `mime_type`, and `size`. Add only the metadata columns that are missing (never `DROP TABLE`):
   ```js
   for (const col of [
     'ALTER TABLE songs ADD COLUMN duration_seconds INTEGER DEFAULT 0',
     'ALTER TABLE songs ADD COLUMN sha256 TEXT',
     'ALTER TABLE songs ADD COLUMN artwork_path TEXT',
   ]) {
     try { db.exec(col); } catch (error) {
       if (!String(error.message).includes('duplicate column name')) throw error;
     }
   }
   ```
   This matches the Termux database schema used by this project: `filename` is the stored audio filename and `size` is its byte length.
4. Expose Range headers in `@fastify/cors`:
   ```js
   await fastify.register(cors, {
     origin: true,
     exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length'],
   });
   ```
5. Wire the helpers into your Fastify 5 routes:
   ```js
   import fs from 'node:fs';
   import path from 'node:path';
   import {
     computeFileSha256,
     extractAudioMetadata,
     streamAudioWithRange,
   } from './streamAndMetadata.mjs';

   fastify.get('/api/health', async () => ({ status: 'ok' }));

   const musicDir = path.resolve('./storage/music');
   const artworkDir = path.resolve('./storage/covers');

   fastify.get('/api/stream/:id', async (request, reply) => {
     const row = db.prepare('SELECT filename FROM songs WHERE id = ?').get(request.params.id);
     if (!row?.filename) return reply.code(404).send({ error: 'Track not found' });

     // Resolve only a filename inside storage/music; never trust a client-supplied path.
     const filePath = path.resolve(musicDir, path.basename(row.filename));
     if (!filePath.startsWith(musicDir + path.sep) || !fs.existsSync(filePath)) {
       return reply.code(404).send({ error: 'Track file not found' });
     }
     return streamAudioWithRange(request, reply, filePath);
   });

   fastify.get('/api/artwork/:id', async (request, reply) => {
     const row = db.prepare('SELECT artwork_path FROM songs WHERE id = ?').get(request.params.id);
     if (!row?.artwork_path) return reply.code(404).send({ error: 'Artwork not found' });

     const artworkPath = path.resolve(artworkDir, path.basename(row.artwork_path));
     if (!artworkPath.startsWith(artworkDir + path.sep) || !fs.existsSync(artworkPath)) {
       return reply.code(404).send({ error: 'Artwork file not found' });
     }
     reply.type(artworkPath.endsWith('.png') ? 'image/png' : 'image/jpeg');
     return reply.send(fs.createReadStream(artworkPath));
   });
   ```
   When saving an upload in `POST /api/upload`, compute `const sha256 = await computeFileSha256(savedPath)` to reject duplicates, and call `const meta = await extractAudioMetadata(savedPath, './storage/covers')`. Persist `meta.title`, `meta.artist`, `meta.album`, `meta.duration` as `duration_seconds`, `meta.mimeType` as `mime_type`, `meta.size` as `size`, plus `sha256` and `meta.artworkPath` as `artwork_path`. Keep `filename` as the generated basename stored under `storage/music`.

   **Public access:** the catalogue and audio stream can be read by clients that can reach the server URL. Do not expose an unrestricted upload endpoint on a public server. Protect `POST /api/upload` with a server-side admin token (never a `VITE_*` secret), and allow only trusted admins to upload. For users outside your Wi-Fi, use a stable HTTPS public endpoint/tunnel; a Termux localhost or LAN URL is not public.
