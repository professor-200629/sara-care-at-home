// node shots.mjs <outdir> <lang> <scale> [route,route...|all] [360x600]
import { createRequire } from 'module'
import fs from 'fs'
import { execFileSync } from 'child_process'
const root = execFileSync('npm', ['root', '-g'], { shell: true }).toString().trim()
const { chromium } = createRequire(root + '/@playwright/cli/package.json')('playwright')
const [out, lang = 'en', scale = '1', only, size = '384x780'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
// HOUR=7.5 shows the app as at half past seven; WHO=student someone without medicines.
const HOUR = process.env.HOUR, WHO = process.env.WHO
const off = HOUR ? (h => { const d = new Date(); d.setHours(Math.floor(h), (h % 1) * 60, 0, 0); return d - Date.now() })(+HOUR) : 0
fs.mkdirSync(out, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })
const cx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
const p = await cx.newPage()
await p.addInitScript(() => { /* noears: the laptop's real microphone must stay out of tests */ delete window.SpeechRecognition; delete window.webkitSpeechRecognition })
await p.addInitScript(off => { const D = Date; if (off) window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off) } static now() { return D.now() + off } } }, off)
p.on('console', m => m.type() === 'error' && console.log('ERR', m.text().slice(0, 200))); p.on('pageerror', e => console.log('PAGEERR', e.message))
const U = 'http://localhost:5174/'
await p.goto(U); await p.evaluate(() => document.fonts.ready)
const want = only === 'all' ? undefined : only?.split(',')
const shot = async n => {
  if (want && !want.includes(n)) return
  await p.screenshot({ path: `${out}/${n}.png` })
  // Words that stick out of the screen, of their button or of their glass.
  const wide = await p.evaluate(() => [...document.querySelectorAll('#root *')].filter(e => {
    if (!e.textContent.trim() || e.closest('[aria-hidden=true], .sheet')) return false
    const r = e.getBoundingClientRect(), c = getComputedStyle(e)
    return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1 || (e.scrollWidth > e.clientWidth + 2 && c.display !== 'inline' && !/auto|scroll/.test(c.overflowX) && e.matches('button, .card, .grow, .title, p, span, h1, h2, h3')))
  }).map(e => `${e.className || e.tagName}: ${e.textContent.trim().slice(0, 40)}`))
  if (wide.length) console.log('WIDE', n, [...new Set(wide)].slice(0, 6))
}
await p.waitForTimeout(1800); await shot('welcome')
await p.evaluate(async ([l, sc]) => { const st = await import('/src/core/store.ts'); st.setState(s => ({ ...s, profile: { ...s.profile, language: l }, settings: { ...s.settings, textScale: +sc, nightGuideAuto: false } })); st.loadDemo(); st.setState(s => ({ ...s, settings: { ...s.settings, emergencyMode: 'simulation' } })); (await import('/src/core/nav.ts')).replace('home') }, [lang, scale])
if (WHO === 'student') await p.evaluate(async () => { const st = await import('/src/core/store.ts'); st.setState(s => ({ ...s, profile: { ...s.profile, name: 'Meghana', age: 19, conditions: [], allergies: [], bloodGroup: undefined, address: undefined }, medicines: [], doseLog: [], plans: [], records: [], checkIns: [], meals: [], memory: [], contacts: s.contacts.slice(0, 2), appointments: [], reminders: [], water: {} })); st.performAction({ type: 'reminder.add', reminder: { text: 'drink water', at: new Date(Date.now() + 5e6 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16), every: 'day' } }) })
await p.waitForTimeout(1600); await shot('home')
await p.mouse.move(190, 400); await p.evaluate(() => scrollTo(0, 620)); await p.waitForTimeout(300); await shot('home2')
await p.evaluate(() => scrollTo(0, 9999)); await p.waitForTimeout(300); await shot('home3')
const go = (r, ps) => p.evaluate(async ([r, ps]) => { (await import('/src/core/nav.ts')).go(r, ps); scrollTo(0, 0) }, [r, ps])
for (const r of ['meds', 'family', 'profile', 'plan', 'plan-add', 'appointments', 'checkin', 'nutrition', 'records', 'settings']) {
  if (want && !want.some(w => w.startsWith(r))) continue
  await go(r); await p.waitForTimeout(700); await shot(r)
  // The whole page, one screen at a time, and anything that sticks out at the side.
  for (let i = 2; i < 12 && await p.evaluate(() => scrollY + innerHeight < document.documentElement.scrollHeight - 2); i++) { await p.evaluate(() => scrollBy(0, innerHeight - 170)); await p.waitForTimeout(250); await shot(r + i) }
}
if (!want || want.some(w => w.startsWith('talk'))) {
  await go('talk'); await p.waitForTimeout(900); await shot('talk')
  const say = t => p.evaluate(async t => { void (await import('/src/voice/conversation.ts')).handleUtterance(t) }, t)
  await say(lang === 'te' ? 'ఈరోజు నేను ఏ మందులు వేసుకోవాలి?' : 'What medicines do I take today?'); await p.waitForTimeout(1600); await shot('talk-short')
  await say(lang === 'te' ? 'నాకు జ్వరం వచ్చింది' : 'I have fever since yesterday'); await p.waitForTimeout(1800); await shot('talk-long')
  await p.waitForTimeout(600)
}
if (!want || want.includes('night')) { await go('night'); await p.waitForTimeout(1500); await shot('night'); await p.locator('.night-tile').nth(2).click(); await p.waitForTimeout(1500); await shot('night-stay'); await p.locator('.night-tile').nth(2).click() }
if (!want || want.includes('night-long')) { await go('night'); await p.waitForTimeout(800); await p.evaluate(async t => { void (await import('/src/voice/conversation.ts')).handleUtterance(t) }, lang === 'te' ? 'నాకు జ్వరం వచ్చింది' : 'I have fever since yesterday'); await p.waitForTimeout(1800); await shot('night-long') }
if (!want || want.includes('emergency')) { await p.evaluate(async () => { const f = await import('/src/emergency/flow.ts'); f.startEmergency('Test'); (await import('/src/core/nav.ts')).go('emergency') }); await p.waitForTimeout(1200); await shot('emergency') }
// The lid on Home after "I took it", and the week in Medicines.
if (!want || want.includes('taken')) { await go('home'); await p.waitForTimeout(900); await p.locator('.lid-top').first().click(); await p.waitForTimeout(1200); await p.locator('.lid').first().scrollIntoViewIfNeeded(); await shot('taken'); await go('meds'); await p.waitForTimeout(900); await p.locator('.seg button').nth(2).click(); await p.waitForTimeout(600); await shot('history') }
// Simulation only: the steps and the words at the end.
if (!want || want.includes('emergency-end')) {
  await p.evaluate(async () => { const f = await import('/src/emergency/flow.ts'); f.cancelEmergency(); f.startEmergency('Test', true); (await import('/src/core/nav.ts')).go('emergency') })
  await p.waitForTimeout(5000); await shot('emergency-run')
  for (let i = 0; i < 90 && await p.evaluate(async () => (await import('/src/emergency/flow.ts')).getEmergency().phase !== 'done'); i++) await p.waitForTimeout(1000)
  await p.waitForTimeout(500); await shot('emergency-end')
  await p.evaluate(() => { document.querySelector('.em-inner').scrollTo(0, 400) }); await p.waitForTimeout(200); await shot('emergency-end2')
}
await b.close()
