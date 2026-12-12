// ChatGPT's mentor questions, typed into Sara's brain as if spoken (example person, offline brain: the browser has no AI key).
// Logs what Sara says (with speech rate and language), reminders and emergency phase after each turn.
import { createRequire } from 'module'
import { execFileSync } from 'child_process'
const root = execFileSync('npm', ['root', '-g'], { shell: true }).toString().trim()
const { chromium } = createRequire(root + '/@playwright/cli/package.json')('playwright')
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
const fakeSpeech = () => {
  window.__said = []; let cur = null
  const end = (u, how) => { if (!u || u.__done) return; u.__done = true; clearTimeout(u.__t); how === 'done' ? u.onend?.({}) : u.onerror?.({ error: 'interrupted' }) }
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speaking: false, pending: false, paused: false, getVoices: () => [], pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
    cancel() { end(cur, 'CUT'); cur = null },
    speak(u) { end(cur, 'CUT'); cur = u; window.__said.push(`[${u.lang} rate ${u.rate}] ${u.text}`); setTimeout(() => u.onstart?.({}), 5); u.__t = setTimeout(() => { end(u, 'done'); if (cur === u) cur = null }, 5 * u.text.length) } } })
  class R { start() {} stop() {} abort() {} } window.SpeechRecognition = window.webkitSpeechRecognition = R
  window.__imp = p => import(performance.getEntriesByType('resource').map(e => e.name).find(n => new URL(n).pathname === p) || p)
}
const lines = JSON.parse(process.argv[2])
const page = await (await b.newContext({ viewport: { width: 384, height: 780 }, isMobile: true, hasTouch: true })).newPage()
const errs = []
page.on('pageerror', e => errs.push(e.message))
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)) })
await page.addInitScript(fakeSpeech)
await page.goto('http://localhost:5174/')
await page.waitForTimeout(800)
await page.evaluate(async () => {
  const st = await window.__imp('/src/core/store.ts'); st.loadDemo()
  st.setState(s => ({ ...s, settings: { ...s.settings, nightGuideAuto: false, handsFree: false, emergencyMode: 'simulation' } }))
  ;(await window.__imp('/src/core/nav.ts')).go('talk')
})
await page.waitForTimeout(1200)
for (const t of lines) {
  const out = await page.evaluate(async t => {
    const c = await window.__imp('/src/voice/conversation.ts'), st = await window.__imp('/src/core/store.ts'), f = await window.__imp('/src/emergency/flow.ts')
    window.__said = []
    const chat0 = st.getState().chat.length
    await c.handleUtterance(t, true)
    for (let i = 0; i < 150 && ['thinking', 'speaking'].includes(c.getConversation().mode); i++) await new Promise(r => setTimeout(r, 100))
    await new Promise(r => setTimeout(r, 300))
    const s = st.getState()
    return { said: window.__said.slice(), chat: s.chat.slice(chat0).filter(x => x.role === 'sara').map(x => x.text),
      reminders: s.reminders.map(r => `${r.text || 'alarm'} @ ${r.at}${r.every ? ' every ' + r.every : ''}`), em: f.getEmergency().phase, route: location.hash, lang: s.profile.language }
  }, t)
  console.log(`\n>> ${t}\n   said: ${out.said.join(' || ') || '(nothing)'}\n   chat: ${out.chat.join(' || ')}\n   reminders: ${out.reminders.join('; ')}\n   emergency: ${out.em}  screen: ${out.route}`)
}
console.log('\nerrors:', errs.length ? errs.join('\n') : 'none')
await b.close()
