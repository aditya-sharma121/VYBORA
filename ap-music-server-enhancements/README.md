# AP Music Server — Fastify 5 + `node:sqlite` Enhancements

Reference helpers for your Termux-hosted **AP Music Server** (Node.js 24, Fastify 5, `node:sqlite`, `@fastify/cors`, `@fastify/multipart`) preserving all existing endpoints:
- `GET /api/status`
- `GET /api/songs` (`?q=`, plus optional `?limit=&offset=`)
- `GET /api/stream/:id` (with `206 Partial Content` HTTP Range support, accurate `Content-Length`, and audio MIME types)
- `GET /api/artwork/:id` (serves embedded cover art when extracted)
- `GET /api/health`
- `POST /api/upload` (SHA-256 duplicate check + metadata extraction)

## Apply in Termux (Without Deleting Existing DB or Files)

1. Install `music-metadata` in your Termux AP Music Server directory:
   ```bash
   npm install music-metadata
   ```
2. Copy `streamAndMetadata.mjs` into your server folder and wire the helpers into your Fastify routes (see comments inside `streamAndMetadata.mjs`).
3. Ensure `@fastify/cors` allows your app origins and exposes `Content-Range`, `Accept-Ranges`, and `Content-Length`:
   ```js
   await fastify.register(cors, {
     origin: true,
     exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length'],
   });
   ```
4. Add non-destructive columns to SQLite using `ALTER TABLE` guarded with `try/catch` (never `DROP TABLE`):
   - `mime_type TEXT`
   - `file_size INTEGER`
   - `duration REAL`
   - `sha256 TEXT`
   - `artwork_path TEXT`
