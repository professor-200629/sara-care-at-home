import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createServer } from './server.mjs';

function listen(server) {
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => {
    resolve(`http://127.0.0.1:${server.address().port}`);
  }));
}

function close(server) {
  return new Promise(resolve => server.close(resolve));
}

async function fakeSpeech() {
  const seen = [];
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, token: req.headers['x-sara-token'], bytes: Buffer.concat(chunks).length });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      if (req.url.startsWith('/status')) {
        res.end(JSON.stringify({ status: 'ready', model: 'base', detail: 'test' }));
      } else {
        res.end(JSON.stringify({ text: 'when is my appointment', lang: 'en', model: 'base' }));
      }
    });
  });
  const url = await listen(server);
  return { server, url, seen };
}

test('static app, health and security headers are served', async () => {
  const sara = createServer({ speechUrl: 'http://127.0.0.1:9' });
  const base = await listen(sara);
  try {
    const health = await fetch(base + '/api/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).ok, true);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.match(health.headers.get('content-security-policy'), /default-src 'self'/);

    const page = await fetch(base + '/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.match(await page.text(), /Sara/);
    assert.equal(page.headers.get('x-frame-options'), 'DENY');

    for (const path of ['/app.mjs', '/care.mjs', '/audio.mjs', '/style.css', '/manifest.webmanifest', '/sw.js', '/icon.svg']) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200, path);
    }

    const head = await fetch(base + '/', { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');

    const missing = await fetch(base + '/../server.mjs');
    assert.equal(missing.status, 404);
    const unknown = await fetch(base + '/nope');
    assert.equal(unknown.status, 404);
  } finally {
    await close(sara);
  }
});

test('speech status is proxied and unavailable upstream degrades safely', async () => {
  const fake = await fakeSpeech();
  const sara = createServer({ speechUrl: fake.url, speechToken: 'secret' });
  const base = await listen(sara);
  try {
    const status = await fetch(base + '/api/speech');
    assert.equal(status.status, 200);
    assert.equal((await status.json()).status, 'ready');
    assert.equal(fake.seen[0].token, 'secret');

    const sent = await fetch(base + '/api/transcribe?lang=te', {
      method: 'POST',
      headers: { 'Content-Type': 'audio/webm' },
      body: Buffer.from('fake-audio')
    });
    assert.equal(sent.status, 200);
    assert.equal((await sent.json()).text, 'when is my appointment');
    assert.equal(fake.seen.at(-1).url, '/transcribe?lang=te');
    assert.equal(fake.seen.at(-1).token, 'secret');
    assert.equal(fake.seen.at(-1).bytes, 10);
  } finally {
    await close(sara);
    await close(fake.server);
  }

  const offline = createServer({ speechUrl: 'http://127.0.0.1:9' });
  const offlineBase = await listen(offline);
  try {
    const status = await fetch(offlineBase + '/api/speech');
    assert.equal(status.status, 200);
    assert.equal((await status.json()).status, 'unavailable');
    const sent = await fetch(offlineBase + '/api/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'audio/webm' },
      body: Buffer.from('fake-audio')
    });
    assert.equal(sent.status, 503);
    assert.match((await sent.json()).error, /unavailable/i);
  } finally {
    await close(offline);
  }
});

test('cross-site, wrong-method and empty uploads are rejected', async () => {
  const fake = await fakeSpeech();
  const sara = createServer({ speechUrl: fake.url });
  const base = await listen(sara);
  try {
    const cross = await fetch(base + '/api/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'audio/webm', Origin: 'https://evil.example' },
      body: Buffer.from('x')
    });
    assert.equal(cross.status, 403);

    const wrong = await fetch(base + '/api/transcribe');
    assert.equal(wrong.status, 405);

    const empty = await fetch(base + '/api/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'audio/webm' }
    });
    assert.equal(empty.status, 400);

    const health = await fetch(base + '/api/health', { method: 'POST' });
    assert.equal(health.status, 405);

    assert.equal(fake.seen.length, 0);
  } finally {
    await close(sara);
    await close(fake.server);
  }
});

test('speech proxy rate limit returns 429', async () => {
  const fake = await fakeSpeech();
  const sara = createServer({ speechUrl: fake.url, rateLimit: 2 });
  const base = await listen(sara);
  try {
    assert.equal((await fetch(base + '/api/speech')).status, 200);
    assert.equal((await fetch(base + '/api/speech')).status, 200);
    const limited = await fetch(base + '/api/speech');
    assert.equal(limited.status, 429);
    assert.match((await limited.json()).error, /too many/i);
  } finally {
    await close(sara);
    await close(fake.server);
  }
});

test('local playback rejects cross-origin and oversized text before synthesis', async () => {
  const server = createServer();
  const base = await listen(server);
  try {
    const url = base + '/api/playback?lang=te';
    assert.equal((await fetch(url)).status, 405);
    assert.equal((await fetch(url, { method: 'POST', headers: { Origin: 'https://example.org' }, body: 'test' })).status, 403);
    assert.equal((await fetch(url, { method: 'POST', body: 'a'.repeat(8193) })).status, 413);
  } finally { await close(server); }
});

test('playback prefers the natural voice from the speech service and passes the token', async () => {
  const seen = [];
  const voice = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      seen.push({ url: req.url, token: req.headers['x-sara-token'], text: Buffer.concat(chunks).toString('utf8') });
      res.writeHead(200, { 'Content-Type': 'audio/wav' }).end(Buffer.from('RIFFfake'));
    });
  });
  const speechUrl = await listen(voice);
  const sara = createServer({ speechUrl, speechToken: 'secret' });
  const base = await listen(sara);
  try {
    const res = await fetch(base + '/api/playback?lang=te', { method: 'POST', body: 'మీ అపాయింట్‌మెంట్ శుక్రవారం' });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-sara-voice'), 'natural');
    assert.equal(Buffer.from(await res.arrayBuffer()).toString(), 'RIFFfake');
    assert.deepEqual(seen, [{ url: '/speak?lang=te', token: 'secret', text: 'మీ అపాయింట్‌మెంట్ శుక్రవారం' }]);
  } finally {
    await close(sara);
    await close(voice);
  }
});
