// Like team.mjs, but speech takes real time (60 ms a letter), the emergency starts by voice on the Talk screen, no position, hands-free on.
// Logs every line Sara starts, finishes or has cut, with seconds since "Sara, help me". Example person only.
import { createRequire } from 'module'
import { execFileSync } from 'child_process'
const root = execFileSync('npm', ['root', '-g'], { shell: true }).toString().trim()
const { chromium } = createRequire(root + '/@playwright/cli/package.json')('playwright')
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
const realSpeech = () => {
  window.__log = []; let cur = null, t0 = () => (window.__t0 ? ((Date.now() - window.__t0) / 1000).toFixed(1) : '-')
  const end = (u, how) => { if (!u || u.__done) return; u.__done = true; clearTimeout(u.__t); window.__log.push(`${t0()} ${how}: ${u.text.slice(0, 60)}`); how === 'done' ? u.onend?.({}) : u.onerror?.({ error: 'interrupted' }) }
  const synth = { speaking: false, pending: false, paused: false, getVoices: () => [], pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
    cancel() { if (cur) window.__log.push(`${t0()} CANCEL called`); end(cur, 'CUT'); cur = null },
    speak(u) { end(cur, 'CUT'); cur = u; window.__log.push(`${t0()} start: ${u.text.slice(0, 60)}`); setTimeout(() => u.onstart?.({}), 10); u.__t = setTimeout(() => { end(u, 'done'); if (cur === u) cur = null }, 60 * u.text.length) } }
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
}
const app = await (await b.newContext({ viewport: { width: 384, height: 780 }, isMobile: true, hasTouch: true })).newPage()
const errs = []
app.on('pageerror', e => errs.push('app: ' + e.message))
await app.addInitScript(realSpeech)
await app.addInitScript(() => { window.__imp = p => import(performance.getEntriesByType('resource').map(e => e.name).find(n => new URL(n).pathname === p) || p) })
await app.addInitScript(() => { class R { start() {} stop() {} abort() {} } window.SpeechRecognition = window.webkitSpeechRecognition = R })
await app.goto('http://localhost:5174/')
await app.waitForTimeout(800)
const code = await app.evaluate(async () => {
  const st = await window.__imp('/src/core/store.ts'); const r = await window.__imp('/src/emergency/responder.ts')
  st.loadDemo()
  const code = r.newCode()
  st.setState(s => ({ ...s, settings: { ...s.settings, nightGuideAuto: false, handsFree: process.env?.HF !== '0', emergencyMode: 'simulation', responderCode: code } }))
  ;(await window.__imp('/src/core/nav.ts')).go('talk')
  return code
}).catch(async () => app.evaluate(async () => {
  const st = await window.__imp('/src/core/store.ts'); const r = await window.__imp('/src/emergency/responder.ts')
  st.loadDemo(); const code = r.newCode()
  st.setState(s => ({ ...s, settings: { ...s.settings, nightGuideAuto: false, handsFree: true, emergencyMode: 'simulation', responderCode: code } }))
  ;(await window.__imp('/src/core/nav.ts')).go('talk'); return code
}))
await app.waitForTimeout(1500)
const team = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
await team.addInitScript(realSpeech)
await team.addInitScript(() => {
  navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [] })
  class R { start() { if (window.__early) return; setTimeout(() => { this.onresult?.({ results: [Object.assign([{ transcript: 'accept' }], { isFinal: true })] }); this.onend?.() }, 1500) } stop() {} abort() { this.onend?.() } }
  window.SpeechRecognition = window.webkitSpeechRecognition = R
})
if (process.env.EARLY) await team.addInitScript(() => { window.__early = true })
await team.goto(process.env.PAGE || 'https://sara-hear.vercel.app/responder')
await team.fill('#code', code)
await team.fill('#name', 'Ravi')
await team.click('#start')
await team.waitForFunction(() => /Connected/.test(document.getElementById('conn').textContent), null, { timeout: 20000 })
await app.evaluate(() => { window.__t0 = Date.now() })
await team.evaluate(t => { window.__t0 = t }, await app.evaluate(() => window.__t0))
await app.evaluate(async () => (await window.__imp('/src/voice/conversation.ts')).handleUtterance('Sara, help me', true))
if (process.env.EARLY) {
  await team.waitForFunction(() => !document.getElementById('req').hidden, null, { timeout: 30000 }); await team.click('#accept'); await team.evaluate(() => window.__log.push('ACCEPT pressed at ' + ((Date.now() - window.__t0) / 1000).toFixed(1))) }
await team.waitForFunction(() => /Sara told/.test(document.getElementById('state').textContent), null, { timeout: 90000 }).catch(() => console.log('team never saw told'))
await app.waitForTimeout(12000)
console.log('SARA:\n' + (await app.evaluate(() => window.__log)).join('\n'))
console.log('TEAM:\n' + (await team.evaluate(() => window.__log)).join('\n'))
console.log('card:', await app.locator('.em-card').first().textContent().catch(() => 'none'))
console.log('errors:', errs.join(' | ') || 'none')
await b.close()
