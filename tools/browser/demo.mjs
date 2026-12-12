import { createRequire } from 'module'
import fs from 'fs'
import { execFileSync } from 'child_process'
const root = execFileSync('npm', ['root', '-g'], { shell: true }).toString().trim()
const { chromium } = createRequire(root + '/@playwright/cli/package.json')('playwright')
fs.mkdirSync('demo', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] })
const p = await (await b.newContext({ viewport: { width: 384, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage()
p.on('pageerror', e => console.log('PAGEERR', e.message))
// A pretend microphone: __hear(text) gives a final sentence to the open session, as the recognizer does, and the session ends.
await p.addInitScript(() => {
  let cur = null; window.__log = []
  class R { start() { cur = this; window.__log.push('mic on'); setTimeout(() => this.onstart?.(), 30) } end() { if (cur === this) cur = null; window.__log.push('mic off'); setTimeout(() => this.onend?.(), 10) } stop() { if (cur === this) this.end() } abort() { this.stop() } }
  window.SpeechRecognition = window.webkitSpeechRecognition = R
  window.__open = () => !!cur
  window.__hear = t => { const r = cur; if (!r) return false; const res = [{ 0: { transcript: t }, isFinal: true }]; r.onresult({ resultIndex: 0, results: res }); r.end(); return true }
})
await p.goto('http://localhost:5174/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600)
await p.evaluate(async () => { const st = await import('/src/core/store.ts'); st.loadDemo(); st.setState(s => ({ ...s, settings: { ...s.settings, nightGuideAuto: false, handsFree: false } })); const f = await import('/src/emergency/flow.ts'); let last = false; setInterval(() => { const a = f.getEmergency().active; if (a !== last) { last = a; window.__log.push(a ? 'EMERGENCY ON' : 'EMERGENCY OFF') } }, 15); (await import('/src/core/nav.ts')).replace('home') })
await p.waitForTimeout(900)
const shot = n => p.screenshot({ path: `demo/${n}.png` })
const hear = async t => { await p.waitForFunction(() => window.__open(), null, { timeout: 20000 }); await p.waitForTimeout(250); const ok = await p.evaluate(t => window.__hear(t), t); if (!ok) console.log('NOT HEARD', t) }
const state = () => p.locator('.talk-state').textContent().catch(() => '-')
await p.getByText('Talk to Sara').first().click()
await hear('The doctor is giving precautions, remember it for me.'); await p.waitForTimeout(600); await shot('1')
for (const t of ['Take less salt.', 'Walk thirty minutes every day.', 'Come back after two weeks.']) await hear(t)
await p.waitForTimeout(700); await shot('2')
await hear("That's all."); await p.waitForTimeout(1800); await shot('3'); console.log('page:', (await p.locator('h1, h2').allTextContents()).join(' | ')); console.log('lines on it:', await p.evaluate(() => [...document.querySelectorAll('input, textarea')].map(x => x.value).filter(Boolean).join(' | ')))
await p.locator('.icon-btn').first().click(); await p.waitForTimeout(1200); await shot('4'); console.log('after one Back:', await state(), '| mic open:', await p.evaluate(() => window.__open()))
await p.locator('.talk-mic, .talk-keys button').nth(1).click().catch(() => {}); await p.waitForTimeout(500); console.log('after tap on the microphone:', await state())
await p.evaluate(() => window.__log.length = 0)
await hear('Sara, help me.'); await p.waitForTimeout(2300); await shot('5')
await p.getByText(/I.m OK/).first().click(); await p.waitForTimeout(6500); await shot('6')
console.log('emergency:', (await p.evaluate(() => window.__log)).join(', ')); console.log('screen:', (await p.locator('h1').allTextContents()).join(' | '))
await b.close()
