import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const publicFiles = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/audio.mjs', ['audio.mjs', 'text/javascript']],
  ['/care.mjs', ['care.mjs', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']]
]);
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/speech' || url.pathname === '/api/transcribe') {
    const read = url.pathname === '/api/speech';
    const reply = (code,data) => res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(data));
    if (req.method !== (read?'GET':'POST')) return reply(405,{error:'Invalid request.'});
    try {
      if (!read && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return reply(403,{error:'Origin mismatch.'});
      const chunks=[];let size=0;
      for await(const part of req){
        size+=part.length;
        if(size>1048576)return reply(413,{error:'Use a shorter phrase.'});
        chunks.push(part);
      }
      const base=process.env.SARA_SPEECH_URL || 'http://127.0.0.1:3031';
      const upstream=await fetch(base+(read?'/status':'/transcribe?lang='+(url.searchParams.get('lang')==='te'?'te':'en')),{
        method:req.method,body:read?undefined:Buffer.concat(chunks),signal:AbortSignal.timeout(read?2000:45000)
      });
      return reply(upstream.status,await upstream.json());
    }catch{return reply(read?200:503,read?{status:'unavailable'}:{error:'Voice service unavailable. Please try again.'});}
  }
  const entry = publicFiles.get(req.url.split('?')[0]);
  if (!entry || !['HEAD','GET'].includes(req.method)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const bytes = await readFile(fileURLToPath(new URL('./' + entry[0], import.meta.url)));
    res.writeHead(200, {'Content-Type': entry[1] + '; charset=utf-8', 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch {
    res.writeHead(500).end('Unable to load Sara.');
  }
}).listen(3000, '0.0.0.0', () => console.log('Sara is ready on http://localhost:3000'));
