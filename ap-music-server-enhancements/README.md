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
3. Add non-destructive columns to your existing SQLite table (never `DROP TABLE`):
   ```js
   for (const col of [
     'ALTER TABLE songs ADD COLUMN mime_type TEXT',
     'ALTER TABLE songs ADD COLUMN file_size INTEGER',
     'ALTER TABLE songs ADD COLUMN duration REAL',
     'ALTER TABLE songs ADD COLUMN sha256 TEXT',
     'ALTER TABLE songs ADD COLUMN artwork_path TEXT',
   ]) {
     try { db.exec(col); } catch { /* column already exists */ }
   }
   ```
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
   import {
     computeFileSha256,
     extractAudioMetadata,
     streamAudioWithRange,
   } from './streamAndMetadata.mjs';

   fastify.get('/api/health', async () => ({ status: 'ok' }));

   fastify.get('/api/stream/:id', async (request, reply) => {
     const row = db.prepare('SELECT file_path FROM songs WHERE id = ?').get(request.params.id);
     if (!row || !fs.existsSync(row.file_path)) {
       return reply.code(404).send({ error: 'Track not found' });
     }
     return streamAudioWithRange(request, reply, row.file_path);
   });

   fastify.get('/api/artwork/:id', async (request, reply) => {
     const row = db.prepare('SELECT artwork_path FROM songs WHERE id = ?').get(request.params.id);
     if (!row?.artwork_path || !fs.existsSync(row.artwork_path)) {
       return reply.code(404).send({ error: 'Artwork not found' });
     }
     reply.type(row.artwork_path.endsWith('.png') ? 'image/png' : 'image/jpeg');
     return reply.send(fs.createReadStream(row.artwork_path));
   });
   ```
   When saving an upload in `POST /api/upload`, compute `const sha256 = await computeFileSha256(savedPath)` to reject or skip duplicates, and call `const meta = await extractAudioMetadata(savedPath, './artwork')` to populate `title`, `artist`, `album`, `duration`, `mime_type`, `file_size`, and `artwork_path`.
