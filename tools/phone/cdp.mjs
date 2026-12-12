// node cdp.mjs <file.js>: runs the file's code in Sara's page on the phone and prints the result.
import { readFileSync } from 'node:fs'
const list = await (await fetch('http://127.0.0.1:9333/json')).json()
const page = list.find(t => t.type === 'page' && t.url.startsWith('https://appassets.sara'))
if (!page) { console.log('no page', list.map(t => t.url)); process.exit(1) }
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise(r => { ws.onopen = r })
let id = 0
const call = (method, params) => new Promise(res => { const n = ++id; const h = e => { const m = JSON.parse(e.data); if (m.id === n) { ws.removeEventListener('message', h); res(m.result ?? m.error) } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id: n, method, params })) })
const r = await call('Runtime.evaluate', { expression: `(async()=>{${readFileSync(process.argv[2], 'utf8')}})()`, awaitPromise: true, returnByValue: true })
console.log(r.exceptionDetails ? 'ERROR ' + JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails) : typeof r.result.value === 'string' ? r.result.value : JSON.stringify(r.result.value, null, 1))
ws.close()
