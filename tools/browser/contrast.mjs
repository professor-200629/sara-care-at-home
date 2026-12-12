// Contrast of every visible text against what really lies behind it: text hidden, screen photographed, brightest part of its box taken.
import { createRequire } from 'module'
import { execFileSync } from 'child_process'
const root = execFileSync('npm', ['root', '-g'], { shell: true }).toString().trim()
const { chromium } = createRequire(root + '/@playwright/cli/package.json')('playwright')
// HOUR=7.5 shows the app as at half past seven; WHO=student someone without medicines.
const HOUR = process.env.HOUR, WHO = process.env.WHO
const off = HOUR ? (h => { const d = new Date(); d.setHours(Math.floor(h), (h % 1) * 60, 0, 0); return d - Date.now() })(+HOUR) : 0
const [lang = 'en', scale = '1', size = '384x780'] = process.argv.slice(2), [width, height] = size.split('x').map(Number)
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const cx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await cx.newPage(), q = await cx.newPage()
await cx.addInitScript(() => { /* noears: the laptop's real microphone must stay out of tests */ delete window.SpeechRecognition
  window.webkitSpeechRecognition = class { start() { setTimeout(() => this.onstart?.(), 20) } stop() { setTimeout(() => this.onend?.(), 10) } abort() { this.stop() } } // hears nothing; with it "or say Hey Sara" stands in the bar
  // A voice that never ends: talk-short and talk-long are measured while Sara speaks, when her light is brightest.
  Object.defineProperty(window, 'speechSynthesis', { value: { speak(u) { setTimeout(() => u.onstart?.(), 20) }, cancel() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {}, pause() {}, resume() {} }, configurable: true })
})
await cx.addInitScript(off => { const D = Date; if (off) window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off) } static now() { return D.now() + off } } }, off)
p.on('pageerror', e => console.log('PAGEERR', e.message))
await p.bringToFront(); await p.goto('http://localhost:5174/'); await p.evaluate(() => document.fonts.ready)
const worst = [], tight = new Map()
const check = async name => {
  // Everything that can be tapped: 56 px, counting the extra room a switch has around it.
  for (const [t, w, h] of await p.evaluate(() => [...document.querySelectorAll('button, a, input:not([hidden]), textarea, summary')].filter(e => e.getClientRects().length && !e.closest('[aria-hidden=true]')).map(e => { const r = e.getBoundingClientRect(), s = e.classList.contains('switch') ? [8, 20] : [0, 0]; return [(e.ariaLabel || e.textContent || e.placeholder || '').slice(0, 24), Math.round(r.width + s[0]), Math.round(r.height + s[1])] }).filter(x => x[1] < 56 || x[2] < 56))) tight.set(name.split('@')[0] + ' ' + t, w + 'x' + h)
  const texts = await p.evaluate(() => {
    const bar = document.querySelector('.bar'), edge = bar ? bar.getBoundingClientRect().top : innerHeight // a line half under the bar is not being read
    const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n; (n = w.nextNode());) {
      if (!n.data.trim() || n.parentElement.closest('[aria-hidden=true],script,style,template')) continue
      const r = document.createRange(); r.selectNodeContents(n); const cs = getComputedStyle(n.parentElement); if (cs.visibility === 'hidden') continue // the Undo under a closed lid
      for (const b of r.getClientRects()) {
        if (b.bottom > edge && !bar?.contains(n.parentElement)) continue
        const cut = n.parentElement.closest('.talk-words > div, .night-words, .em-inner, .sheet')?.getBoundingClientRect(); if (cut && (b.top < cut.top || b.bottom > cut.bottom)) continue // cut off by its own scroll box
        if (b.width < 4 || b.top < 0 || b.bottom > innerHeight || b.left < 0 || b.right > innerWidth) continue
        const at = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); if (!at || !(at.contains(n.parentElement) || n.parentElement.contains(at))) continue
        let o = 1; for (let e = n.parentElement; e; e = e.parentElement) o *= +getComputedStyle(e).opacity
        out.push({ t: n.data.trim().slice(0, 28), x: b.x, y: b.y, w: b.width, h: b.height, c: cs.color, px: parseFloat(cs.fontSize), fw: +cs.fontWeight, o, dis: !!n.parentElement.closest(':disabled') })
      }
    }
    return out
  })
  const css = await p.addStyleTag({ content: '*{color:transparent!important;-webkit-text-fill-color:transparent!important;animation-play-state:paused!important;transition:none!important} svg{visibility:hidden!important} ::placeholder{color:transparent!important}' })
  const png = (await p.screenshot()).toString('base64'); await css.evaluate(e => e.remove())
  const res = await q.evaluate(async ([png, texts]) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0)
    const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b)
    return texts.map(t => {
      const d = g.getImageData(Math.round(t.x), Math.round(t.y), Math.max(1, Math.round(t.w)), Math.max(1, Math.round(t.h))).data, ls = []
      for (let i = 0; i < d.length; i += 4) ls.push(L(d[i], d[i + 1], d[i + 2])); ls.sort((a, b) => a - b)
      const m = t.c.match(/[\d.]+/g).map(Number), f = L(m[0], m[1], m[2]), a = (m[3] ?? 1) * t.o, cr = bg => { const x = f * a + bg * (1 - a), hi = Math.max(x, bg), lo = Math.min(x, bg); return (hi + .05) / (lo + .05) }
      const big = t.px >= 24 || (t.px >= 18.66 && t.fw >= 700)
      return { ...t, cr: Math.min(cr(ls[Math.floor(ls.length * .97)]), cr(ls[Math.floor(ls.length * .03)])), need: big ? 3 : 4.5 }
    })
  }, [png, texts])
  for (const r of res) if (!r.dis) worst.push({ name, ...r })
}
await p.waitForTimeout(1800); await check('welcome')
await p.evaluate(async ([l, sc]) => { const st = await import('/src/core/store.ts'); st.setState(s => ({ ...s, profile: { ...s.profile, language: l }, settings: { ...s.settings, textScale: +sc, nightGuideAuto: false } })); st.loadDemo(); (await import('/src/core/nav.ts')).replace('home') }, [lang, scale])
if (WHO === 'student') await p.evaluate(async () => { const st = await import('/src/core/store.ts'); st.setState(s => ({ ...s, profile: { ...s.profile, name: 'Meghana', age: 19, conditions: [], allergies: [], bloodGroup: undefined, address: undefined }, medicines: [], doseLog: [], plans: [], records: [], checkIns: [], meals: [], memory: [], contacts: s.contacts.slice(0, 2), appointments: [], reminders: [], water: {} })); st.performAction({ type: 'reminder.add', reminder: { text: 'drink water', at: new Date(Date.now() + 5e6 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16), every: 'day' } }) })
const go = r => p.evaluate(async r => { const n = await import('/src/core/nav.ts'); r === 'home' ? n.replace(r) : n.go(r); scrollTo(0, 0) }, r)
for (const r of ['home', 'meds', 'family', 'profile', 'plan', 'plan-add', 'appointments', 'checkin', 'nutrition', 'records', 'settings']) {
  await go(r); await p.waitForTimeout(900)
  for (let y = 0; ; y += 260) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(120); await check(r + '@' + y); if (await p.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2)) break }
}
const say = t => p.evaluate(async t => { void (await import('/src/voice/conversation.ts')).handleUtterance(t) }, t)
await go('talk'); await p.waitForTimeout(900); await check('talk')
await say('What medicines do I take today?'); await p.waitForTimeout(1500); await check('talk-short'); await say('I have fever since yesterday'); await p.waitForTimeout(1500); await check('talk-long')
console.log('while measured:', await p.evaluate(() => document.querySelector('.talk')?.innerText.split('\n').find(x => /speaking|చెప్తోంది|మాట్లాడుతోంది|చెబుతోంది/i.test(x)) ?? 'WRONG: Sara is not speaking; start the dev server again, a changed file is loaded twice'))
await go('night'); await p.waitForTimeout(1500); await check('night')
// Simulation: the countdown and the first step.
await p.evaluate(async () => { (await import('/src/emergency/flow.ts')).startEmergency('Test', true); (await import('/src/core/nav.ts')).go('emergency') })
await p.waitForTimeout(1500); await check('emergency'); await p.waitForTimeout(6000); await check('emergency-run')
console.log('taps under 56 px:', tight.size, [...tight].map(x => x.join(' ')).join(', '))
const small = new Map(worst.filter(w => w.px < 17.9).map(w => [`${w.name.split('@')[0]} ${JSON.stringify(w.t)}`, w.px]))
console.log('letters under 18 px:', small.size, [...small].map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '))
const bad = worst.filter(w => w.cr < w.need), seen = new Set()
console.log(lang, scale, 'texts', worst.length, 'below the rule', bad.length)
for (const w of worst.sort((a, b) => a.cr / a.need - b.cr / b.need)) { const k = w.name.split('@')[0] + w.t; if (seen.has(k)) continue; seen.add(k); if (seen.size > 9) break; console.log(w.cr.toFixed(2), 'need', w.need, w.name, JSON.stringify(w.t), w.c, 'y' + Math.round(w.y)) }
await b.close()
