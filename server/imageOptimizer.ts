import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';

const ALLOWED_WIDTHS = [320, 480, 640, 800, 1024, 1280, 1600] as const;
const MAX_SOURCE_BYTES = 30 * 1024 * 1024; // 30 MB safety limit

const UPLOADS_DIR = path.resolve(process.cwd(), '.data', 'uploads');
const PUBLIC_ASSETS_DIR = path.resolve(process.cwd(), 'public', 'assets');
const DIST_ASSETS_DIR = path.resolve(process.cwd(), 'dist', 'assets');
const IMG_CACHE_DIR = path.resolve(process.cwd(), '.data', 'img-cache');

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
};

type SharpFn = typeof import('sharp').default;
let sharpLoaderPromise: Promise<SharpFn | null> | null = null;

async function getSharp(): Promise<SharpFn | null> {
  if (!sharpLoaderPromise) {
    sharpLoaderPromise = import('sharp')
      .then((mod) => {
        const resolved = (mod as unknown as { default?: SharpFn }).default ?? (mod as unknown as SharpFn);
        return typeof resolved === 'function' ? resolved : null;
      })
      .catch(() => null);
  }
  return sharpLoaderPromise;
}

function snapToAllowedWidth(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  for (const allowed of ALLOWED_WIDTHS) {
    if (num <= allowed) return allowed;
  }
  return ALLOWED_WIDTHS[ALLOWED_WIDTHS.length - 1];
}

function resolveLocalImagePath(rawSrc: string): { filePath: string; ext: string } | null {
  const trimmed = rawSrc.trim().split('?')[0].split('#')[0];
  if (!trimmed.startsWith('/')) return null;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.includes('\0')) return null;

  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return null;
  }
  if (decoded.includes('..') || decoded.includes('\\') || decoded.includes('\0')) return null;

  const ext = path.extname(decoded).slice(1).toLowerCase();
  if (!EXT_TO_MIME[ext]) return null;

  if (decoded.startsWith('/uploads/')) {
    const rel = decoded.slice('/uploads/'.length);
    if (!rel || rel.includes('/')) return null;
    const resolved = path.resolve(UPLOADS_DIR, rel);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
    if (fs.existsSync(resolved)) {
      return { filePath: resolved, ext };
    }
    return null;
  }

  if (decoded.startsWith('/assets/')) {
    const rel = decoded.slice('/assets/'.length);
    if (!rel) return null;
    for (const baseDir of [PUBLIC_ASSETS_DIR, DIST_ASSETS_DIR]) {
      const resolved = path.resolve(baseDir, rel);
      if (resolved.startsWith(baseDir + path.sep) && fs.existsSync(resolved)) {
        return { filePath: resolved, ext };
      }
    }
    return null;
  }

  return null;
}

export async function handleResponsiveImageRequest(req: Request, res: Response): Promise<void> {
  const rawSrc = typeof req.query['src'] === 'string' ? req.query['src'] : '';
  const width = snapToAllowedWidth(req.query['w']);

  const resolved = resolveLocalImagePath(rawSrc);
  if (!resolved) {
    res.status(404).end();
    return;
  }

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(resolved.filePath);
    if (!stat.isFile() || stat.size === 0 || stat.size > MAX_SOURCE_BYTES) {
      res.status(404).end();
      return;
    }
  } catch {
    res.status(404).end();
    return;
  }

  // Always serve GIFs directly (preserve animation) or when no width requested
  const sharp = await getSharp();
  if (!sharp || !width || resolved.ext === 'gif') {
    res.setHeader('Content-Type', EXT_TO_MIME[resolved.ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved.filePath);
    return;
  }

  const acceptHeader = String(req.headers['accept'] || '').toLowerCase();
  const wantsWebp = acceptHeader.includes('image/webp');
  const outExt = wantsWebp ? 'webp' : resolved.ext === 'png' ? 'png' : 'jpg';
  const outMime = outExt === 'webp' ? 'image/webp' : outExt === 'png' ? 'image/png' : 'image/jpeg';

  const cacheKey = crypto
    .createHash('sha256')
    .update(`${resolved.filePath}|${stat.mtimeMs}|${stat.size}|w=${width}|fmt=${outExt}`)
    .digest('hex');
  const cachedFilePath = path.resolve(IMG_CACHE_DIR, `${cacheKey}.${outExt}`);
  if (!cachedFilePath.startsWith(IMG_CACHE_DIR + path.sep)) {
    res.status(403).end();
    return;
  }

  res.setHeader('Vary', 'Accept');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

  if (fs.existsSync(cachedFilePath)) {
    res.setHeader('Content-Type', outMime);
    res.sendFile(cachedFilePath);
    return;
  }

  try {
    await fs.promises.mkdir(IMG_CACHE_DIR, { recursive: true });
    let pipeline = sharp(resolved.filePath)
      .rotate()
      .resize({ width, withoutEnlargement: true });

    if (outExt === 'webp') {
      pipeline = pipeline.webp({ quality: 82, effort: 4 });
    } else if (outExt === 'png') {
      pipeline = pipeline.png({ compressionLevel: 8, palette: true });
    } else {
      pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true });
    }

    const buffer = await pipeline.toBuffer();
    const tmpPath = `${cachedFilePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    await fs.promises.writeFile(tmpPath, buffer);
    await fs.promises.rename(tmpPath, cachedFilePath).catch(async () => {
      await fs.promises.unlink(tmpPath).catch(() => undefined);
    });

    res.setHeader('Content-Type', outMime);
    res.send(buffer);
  } catch (err) {
    console.error('GET /api/img optimization fallback:', err);
    res.setHeader('Content-Type', EXT_TO_MIME[resolved.ext] || 'application/octet-stream');
    res.sendFile(resolved.filePath);
  }
}
