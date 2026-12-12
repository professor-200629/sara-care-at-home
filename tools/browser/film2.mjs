// node film.mjs <out> <lang> <seconds> "ms:selector"...
import { createRequire } from 'module'
import fs from 'fs'
import { execFileSync } from 'child_process'
const root = execFileSync('npm', ['root', '-g'], { shell: true }).toString().trim()
const { chromium } = createRequire(root + '/@playwright/cli/package.json')('playwright')
const [out, lang, secs, ...clicks] = process.argv.slice(2)
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] })
const p = await (await b.newContext({ viewport: { width: 384, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage()
await p.addInitScript(() => { // a pretend microphone
  let cur = null
  class R { start() { cur = this; setTimeout(() => this.onstart?.(), 30) } end() { if (cur === this) cur = null; setTimeout(() => this.onend?.(), 10) } stop() { if (cur === this) this.end() } abort() { this.stop() } }
  window.SpeechRecognition = window.webkitSpeechRecognition = R
  window.__part = t => cur?.onresult({ resultIndex: 0, results: [{ 0: { transcript: t }, isFinal: false }] })
  window.__hear = t => { const r = cur; if (r) { r.onresult({ resultIndex: 0, results: [{ 0: { transcript: t }, isFinal: true }] }); r.end() } }
})
p.on('pageerror', e => console.log('PAGEERR', e.message))
await p.goto('http://localhost:5174/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(700)
await p.evaluate(async l => { const st = await import('/src/core/store.ts'); st.setState(s => ({ ...s, profile: { ...s.profile, language: l }, settings: { ...s.settings, nightGuideAuto: false } })); st.loadDemo(); st.setState(s => ({ ...s, settings: { ...s.settings, handsFree: false } })); (await import('/src/core/nav.ts')).replace('home') }, lang)
await p.waitForTimeout(2600)
const c = await p.context().newCDPSession(p), fr = []; let t0 = 0
c.on('Page.screencastFrame', e => { const f = String(fr.length).padStart(5, '0') + '.jpg'; fs.writeFileSync(`${out}/${f}`, Buffer.from(e.data, 'base64')); fr.push([f, e.metadata.timestamp]); c.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}) })
await c.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 }); t0 = Date.now() / 1000
const marks = []
for (const s of clicks) { const ms = +s.slice(0, s.indexOf(':')), sel = s.slice(s.indexOf(':') + 1); await p.waitForTimeout(Math.max(0, ms - (Date.now() / 1000 - t0) * 1000)); marks.push([sel, Date.now() / 1000])
  if (sel.startsWith('part=')) await p.evaluate(t => window.__part(t), sel.slice(5)); else if (sel.startsWith('hear=')) await p.evaluate(t => window.__hear(t), sel.slice(5)); else if (sel.startsWith('say=')) await p.evaluate(async t => { void (await import('/src/voice/conversation.ts')).handleUtterance(t) }, sel.slice(4)); else if (sel === 'back') await p.goBack().catch(() => {}); else await p.locator(sel).first().click({ noWaitAfter: true }) }
await p.waitForTimeout(Math.max(0, +secs * 1000 - (Date.now() / 1000 - t0) * 1000)); await c.send('Page.stopScreencast'); await b.close()
fs.writeFileSync(`${out}/times.json`, JSON.stringify({ fr, marks })); console.log('frames', fr.length, marks.map(m => `${m[0]} at ${(m[1] - t0).toFixed(2)}`).join(' | '))
fs.writeFileSync(`${out}/list.txt`, fr.map(([f, t], i) => `file '${f}'\nduration ${((fr[i + 1]?.[1] ?? t + .033) - t).toFixed(4)}`).join('\n'))
