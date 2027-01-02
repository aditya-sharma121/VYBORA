import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseFile } from 'music-metadata';

export const AUDIO_MIME_MAP = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/opus',
};

export function getAudioMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return AUDIO_MIME_MAP[ext] ?? 'application/octet-stream';
}

export function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

export async function extractAudioMetadata(filePath, artworkDir) {
  const stat = await fs.promises.stat(filePath);
  const fallbackTitle = path.basename(filePath, path.extname(filePath));
  const result = {
    title: fallbackTitle,
    artist: 'Unknown Artist',
    album: 'Unknown Album',
    duration: 0,
    bitrate: null,
    mimeType: getAudioMimeType(filePath),
    size: stat.size,
    artworkPath: null,
  };

  try {
    const meta = await parseFile(filePath, { duration: true });
    if (meta.common.title) result.title = meta.common.title.trim();
    if (meta.common.artist) result.artist = meta.common.artist.trim();
    if (meta.common.album) result.album = meta.common.album.trim();
    if (meta.format.duration) result.duration = Math.round(meta.format.duration);
    if (meta.format.bitrate) result.bitrate = Math.round(meta.format.bitrate / 1000);

    const pic = meta.common.picture?.[0];
    if (pic && artworkDir) {
      await fs.promises.mkdir(artworkDir, { recursive: true });
      const ext = pic.format === 'image/png' ? '.png' : '.jpg';
      const base = crypto.createHash('sha256').update(filePath).digest('hex').slice(0, 24);
      const outPath = path.join(artworkDir, `${base}${ext}`);
      await fs.promises.writeFile(outPath, pic.data);
      result.artworkPath = outPath;
    }
  } catch {
    // Keep safe fallbacks without failing uploads
  }

  return result;
}

/**
 * Fastify 5 HTTP Range audio streamer (supports seeking & scrubbing).
 */
export async function streamAudioWithRange(request, reply, filePath) {
  const stat = await fs.promises.stat(filePath);
  const total = stat.size;
  const mime = getAudioMimeType(filePath);
  const range = request.headers.range;

  reply.header('Accept-Ranges', 'bytes');
  reply.header('Content-Type', mime);

  if (!range) {
    reply.code(200);
    reply.header('Content-Length', String(total));
    return reply.send(fs.createReadStream(filePath));
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!match) {
    reply.code(416);
    reply.header('Content-Range', `bytes */${total}`);
    return reply.send({ error: 'Invalid Range header' });
  }

  let start;
  let end;

  if (!match[1] && match[2]) {
    // Suffix range, e.g. bytes=-500 (the final 500 bytes).
    const suffixLength = Number(match[2]);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0 || total <= 0) {
      reply.code(416);
      reply.header('Content-Range', `bytes */${total}`);
      return reply.send({ error: 'Requested range not satisfiable' });
    }
    start = Math.max(total - suffixLength, 0);
    end = total - 1;
  } else {
    start = match[1] ? Number(match[1]) : 0;
    end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  }

  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    total <= 0 ||
    start > end ||
    start >= total
  ) {
    reply.code(416);
    reply.header('Content-Range', `bytes */${total}`);
    return reply.send({ error: 'Requested range not satisfiable' });
  }

  const chunkSize = end - start + 1;
  reply.code(206);
  reply.header('Content-Range', `bytes ${start}-${end}/${total}`);
  reply.header('Content-Length', String(chunkSize));
  return reply.send(fs.createReadStream(filePath, { start, end }));
}
