import { execFile } from 'node:child_process';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PUBLIC_FILES = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.mjs', ['app.mjs', 'text/javascript; charset=utf-8']],
  ['/audio.mjs', ['audio.mjs', 'text/javascript; charset=utf-8']],
  ['/care.mjs', ['care.mjs', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json; charset=utf-8']],
  ['/sw.js', ['sw.js', 'text/javascript; charset=utf-8']],
  ['/icon.svg', ['icon.svg', 'image/svg+xml']]
]);

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=(self), geolocation=(), camera=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "media-src 'self' blob:",
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ].join('; ')
};

const MAX_AUDIO_BYTES = 1024 * 1024;

function sendJson(res, code, data) {
  if (res.writableEnded) return;
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS
  });
  res.end(JSON.stringify(data));
}

function clientKey(req) {
  return req.socket.remoteAddress || 'unknown';
}

export function createServer(options = {}) {
  const speechUrl = options.speechUrl || process.env.SARA_SPEECH_URL || 'http://127.0.0.1:3031';
  const speechToken = options.speechToken || process.env.SARA_SPEECH_TOKEN || '';
  const rateLimit = Number.isFinite(options.rateLimit) ? options.rateLimit : 60;
  const rateWindowMs = 60000;
  let synthesizing = false;
  const buckets = new Map();

  function limited(req) {
    const key = clientKey(req);
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || now > bucket.reset) {
      buckets.set(key, { count: 1, reset: now + rateWindowMs });
      return false;
    }
    bucket.count += 1;
    return bucket.count > rateLimit;
  }

  async function proxySpeech(req, res, url) {
    const read = url.pathname === '/api/speech';
    const playback = url.pathname === '/api/playback';
    if (req.method !== (read ? 'GET' : 'POST')) {
      return sendJson(res, 405, { error: 'Invalid request.' });
    }
    if (limited(req)) {
      return sendJson(res, 429, { error: 'Too many requests. Please wait a moment.' });
    }
    if (!read) {
      const origin = req.headers.origin;
      if (origin) {
        let originHost = '';
        try { originHost = new URL(origin).host; } catch { originHost = ''; }
        if (!originHost || originHost !== req.headers.host) {
          return sendJson(res, 403, { error: 'Origin mismatch.' });
        }
      }
      if (req.headers['sec-fetch-site'] === 'cross-site') {
        return sendJson(res, 403, { error: 'Cross-site request blocked.' });
      }
    }

    let chunks = [];
    let size = 0;
    if (!read) {
      for await (const part of req) {
        size += part.length;
        if (size > (playback ? 8192 : MAX_AUDIO_BYTES)) {
          res.once('finish', () => req.destroy());
          return sendJson(res, 413, { error: 'Use a shorter phrase.' });
        }
        chunks.push(part);
      }
      if (!size) return sendJson(res, 400, { error: 'No audio received.' });
    }

    if (playback) {
      const langCode = url.searchParams.get('lang') === 'te' ? 'te' : 'en';
      // Prefer the natural local voice in the speech service; eSpeak NG is the fallback.
      try {
        const headers = { 'Content-Type': 'text/plain; charset=utf-8' };
        if (speechToken) headers['X-Sara-Token'] = speechToken;
        const upstream = await fetch(speechUrl + '/speak?lang=' + langCode, {
          method: 'POST', headers, body: Buffer.concat(chunks), signal: AbortSignal.timeout(15000)
        });
        if (upstream.ok && (upstream.headers.get('content-type') || '').startsWith('audio/')) {
          const wav = Buffer.from(await upstream.arrayBuffer());
          res.writeHead(200, { ...SECURITY_HEADERS, 'Cache-Control': 'no-store', 'Content-Type': 'audio/wav', 'X-Sara-Voice': 'natural' });
          return res.end(wav);
        }
      } catch { /* speech service down: use eSpeak NG */ }
      if (synthesizing) return sendJson(res, 429, { error: 'Playback busy.' });
      synthesizing = true;
      const child = execFile('espeak-ng', ['--stdout', '--stdin', '-v', langCode, '-s', '155'],
        { encoding: 'buffer', timeout: 8000, maxBuffer: 12 * 1024 * 1024 }, (error, wav) => {
          synthesizing = false;
          if (error) return sendJson(res, 503, { error: 'Local playback unavailable.' });
          res.writeHead(200, { ...SECURITY_HEADERS, 'Cache-Control': 'no-store', 'Content-Type': 'audio/wav', 'X-Sara-Voice': 'espeak' }).end(wav);
        });
      child.stdin.on('error', () => {}); // Missing optional binary closes stdin.
      child.stdin.end(Buffer.concat(chunks));
      return;
    }

    const target = speechUrl + (read
      ? (url.searchParams.get('lang') === 'te' ? '/status?lang=te' : '/status')
      : '/transcribe?lang=' + (url.searchParams.get('lang') === 'te' ? 'te' : 'en'));
    const headers = {};
    if (speechToken) headers['X-Sara-Token'] = speechToken;
    if (!read) headers['Content-Type'] = req.headers['content-type'] || 'application/octet-stream';

    try {
      const upstream = await fetch(target, {
        method: req.method,
        headers,
        body: read ? undefined : Buffer.concat(chunks),
        signal: AbortSignal.timeout(read ? 2500 : 45000)
      });
      const data = await upstream.json().catch(() => ({ error: 'Voice service returned an invalid response.' }));
      return sendJson(res, upstream.status, data);
    } catch {
      if (read) return sendJson(res, 200, { status: 'unavailable' });
      return sendJson(res, 503, { error: 'Voice service unavailable. Please try again.' });
    }
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');

    if (url.pathname === '/api/health') {
      if (req.method !== 'GET') return sendJson(res, 405, { error: 'Invalid request.' });
      return sendJson(res, 200, { ok: true, app: 'sara', version: 2 });
    }
    if (url.pathname === '/api/speech' || url.pathname === '/api/transcribe' || url.pathname === '/api/playback') {
      return proxySpeech(req, res, url);
    }

    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { ...SECURITY_HEADERS, Allow: 'GET, HEAD' }).end();
      return;
    }
    const entry = PUBLIC_FILES.get(url.pathname);
    if (!entry) {
      res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    try {
      const bytes = await readFile(fileURLToPath(new URL('./' + entry[0], import.meta.url)));
      res.writeHead(200, {
        'Content-Type': entry[1],
        'Cache-Control': 'no-store',
        'Content-Length': bytes.length,
        ...SECURITY_HEADERS
      });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch {
      res.writeHead(500, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }).end('Unable to load Sara.');
    }
  });
}

export function startServer({ port = Number(process.env.PORT) || 3000, host = process.env.SARA_BIND || '127.0.0.1' } = {}) {
  const server = createServer();
  server.listen(port, host, () => {
    console.log(`Sara is ready on http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
