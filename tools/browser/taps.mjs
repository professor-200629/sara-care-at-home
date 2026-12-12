// Taps through the safety and ease rules of 11 Dec (docs/DECISIONS.md) on the finished build (`npm run build` in app/ first), without a server.
// Every line must say ok. Usage: node taps.mjs <folder for the pictures>
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'
const root = execFileSync('npm root -g', { shell: true }).toString().trim()
const { chromium } = createRequire(root + '/@playwright/cli/package.json')('playwright')
const out = process.argv[2] ?? path.join(process.env.TEMP, 'sara-taps'), dist = new URL('../../app/dist/', import.meta.url).pathname.slice(1).replaceAll('%20', ' '); fs.mkdirSync(out, { recursive: true })
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] })
const ok = (n, v, more = '') => console.log(v ? 'ok  ' : 'FAIL', n, more)
async function open(hour, size = [384, 780]) {
  const d = new Date(); d.setHours(Math.floor(hour), (hour % 1) * 60, 0, 0); const off = d - Date.now()
  const cx = await b.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  await cx.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'localhost:5999') return r.abort(); const f = path.join(dist, u.pathname === '/' ? 'index.html' : u.pathname); fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: T[path.extname(f)] ?? 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }) })
  const p = await cx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.setDefaultTimeout(5000)
  await p.addInitScript(off => {
    const D = Date; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off) } static now() { return D.now() + off } }
    let cur; class R { start() { cur = this; setTimeout(() => this.onstart?.(), 30) } stop() { const c = this; setTimeout(() => c.onend?.(), 10) } abort() { this.stop() } } ; window.SpeechRecognition = window.webkitSpeechRecognition = R
    window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { speak(u) { window.__said.push(u.text); setTimeout(() => u.onstart?.(), 20) }, cancel() {}, getVoices: () => [], addEventListener() {}, removeEventListener() {}, pause() {}, resume() {} }, configurable: true })
  }, off)
  await p.goto('http://localhost:5999/'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(1300)
  p.shot = n => p.screenshot({ path: `${out}/${n}.png` }); p.w = ms => p.waitForTimeout(ms)
  p.t = async (x, i = 0) => { await (/^[.#\[]/.test(x) ? p.locator(x) : p.getByText(x, { exact: true })).nth(i).tap(); await p.waitForTimeout(650) }
  p.text = () => p.locator('#root').innerText(); p.y = () => p.evaluate(() => scrollY)
  return p
}
const demo = async (p, l = 'English') => { await p.t(l); await p.t(l === 'English' ? 'See an example first' : 'ముందు ఒక ఉదాహరణ చూడండి'); await p.w(1000) }
const run = async (n, f) => { try { await f() } catch (e) { ok(n, false, e.message.split('\n')[0]) } }

await run('onboarding', async () => {
  const p = await open(23.5)
  await p.t('తెలుగు'); await p.t('.icon-btn >> nth=0'); ok('11 arrow goes back to the languages', (await p.text()).includes('English'))
  await p.t('English'); await p.locator('input').first().fill('Meghana'); await p.t('Next'); ok('11 phone Back goes one step back', await p.evaluate(() => window.saraBack())); await p.w(600); await p.shot('1-back')
  ok('11 the name is still there', await p.locator('input').first().inputValue() === 'Meghana')
  await p.t('Next'); await p.locator('input[type=tel]').first().fill('98480'); await p.w(200); ok('1 half a number: warned', (await p.text()).includes('10 digits') && await p.locator('.btn.primary').last().isDisabled())
  await p.locator('input[type=tel]').first().fill('9848012345'); await p.t('Start with Sara'); await p.w(900)
  ok('10 first start at 23:30 shows Home', (await p.text()).includes('Talk to Sara') && !(await p.text()).includes('I need help now'))
  await p.t('Family'); ok('1 the number is kept as Neighbour', (await p.text()).includes('Neighbour')); await p.shot('1-family')
  await p.reload(); await p.w(1500); ok('10 the next start at night opens Night Guide', (await p.text()).includes('I need help now')); await p.context().close()
})
await run('home', async () => {
  const p = await open(20.7); await demo(p); await p.shot('2-twice')
  const x = await p.text(); ok('2 both doses named, with the warning', /Late: it was for 8:30/.test(x) && /This one is for 8:30/.test(x) && /Do not take both together/.test(x))
  await p.locator('.card', { hasText: 'Late: it was for 8:30' }).getByText('I took it').tap(); await p.w(900); await p.locator('.card', { hasText: 'This one is for' }).scrollIntoViewIfNeeded(); await p.shot('2-one-taken'); ok('2 the other one says when one was taken', /You already took one at 8:4/.test(await p.text())); await p.w(6000)
  await p.evaluate(() => document.querySelector('.more').scrollIntoView({ block: 'center' })); await p.w(300); const y = await p.y(); await p.t('.more button >> nth=1'); ok('7 a new page opens at its top', await p.y() === 0)
  await p.evaluate(() => scrollTo(0, 200)); await p.evaluate(() => window.saraBack()); await p.w(500); ok('7 Back returns to the place', Math.abs(await p.y() - y) < 3, `${y} ${await p.y()}`)
  await p.t('.icon-btn[aria-label="Add a glass"] >> nth=0'); ok('9 water has its Undo', /One glass added/.test(await p.text()) && /4 of 8/.test(await p.text())); await p.t('.toast button'); ok('9 Undo takes the glass back', /3 of 8/.test(await p.text()))
  // The SOS key left Home (Balu, 12 Dec): the simulation banner check needs another way into the emergency now (Check-in, chest pain).
  await p.context().close()
})
await run('meds', async () => {
  const p = await open(9, [360, 600]); await demo(p); await p.t('Medicines'); await p.t('I took it'); await p.shot('8-toast'); ok('8 message shown', await p.locator('.toast').count() === 1)
  await p.t('[role=tab] >> nth=2'); ok('8 the next tap sends it away', await p.locator('.toast').count() === 0); await p.t('All'); ok('8 the tab opens', /Sara never changes a dose/.test(await p.text()))
  await p.t('.list-row >> nth=0'); await p.shot('6-detail'); ok('6 honest words', /This is what you saved/.test(await p.text())); await p.evaluate(() => window.saraBack()); await p.w(600)
  await p.evaluate(() => scrollTo(0, 0)); await p.t('Add'); await p.shot('12-add'); const bx = await p.getByText('Add medicines myself').boundingBox(); ok('12 by hand stands first', bx.y + bx.height < 600, String(Math.round(bx.y)))
  await p.t('Add medicines myself'); await p.shot('6-form'); const f = p.locator('.sheet input'); ok('6 no dose filled in', await f.nth(2).inputValue() === ''); ok('6 it says what is missing', /needs a name, a dose and a time/.test(await p.text()))
  await f.nth(0).fill('Vitamin D'); await f.nth(2).fill('1 tablet'); const time = p.locator('.sheet input[type=time]')
  await time.fill('09:00'); await p.t('Add time'); await time.fill('21:00'); await p.locator('.sheet .btn.primary').tap(); await p.w(800)
  ok('3 both times are there', /9 AM, 9 PM/.test(await p.text())); ok('7 the page to check opens at its top', await p.y() === 0); await p.shot('3-check'); await p.context().close()
})
await run('talk', async () => {
  const p = await open(13); await demo(p); await p.t('.speak >> nth=0'); await p.w(900); await p.shot('13-listen'); ok('examples while she listens', (await p.locator('.v-say button').count()) === 4)
  await p.t('.v-say button >> nth=0'); await p.w(1200); ok('a tapped example is answered aloud', (await p.evaluate(() => window.__said.length)) > 0 && /Today's medicines/.test(await p.text()))
  await p.evaluate(() => window.saraBack()); await p.w(900); await p.t('.type >> nth=0'); await p.w(600); await p.shot('13-type')
  for (const q of ['I have a headache', 'I have fever', 'I have a cough', 'The doctor is giving advice, remember it']) { await p.locator('.talk-input input').fill(q); await p.t('.talk-input .go >> nth=0'); await p.w(900) }
  const n = await p.evaluate(() => window.__said.length); await p.locator('.talk-input input').fill('Walk every day'); await p.t('.talk-input .go >> nth=0'); await p.w(800); await p.shot('13-notes')
  await p.getByRole('button', { name: 'Done' }).tap(); await p.w(1500); await p.shot('13-notes-done'); ok('the typed doctor\'s words end with Done', !/What the doctor said/.test(await p.text()) || /Check your plan/.test(await p.text())); ok('and nothing is spoken', await p.evaluate(() => window.__said.length) === n)
  await p.evaluate(() => { window.saraBack() }); await p.w(800); if (await p.locator('.type').count()) await p.t('.type >> nth=0'); await p.w(500); await p.getByRole('button', { name: 'Earlier' }).tap(); await p.w(900); await p.shot('13-earlier')
  ok('13 Earlier opens at the newest line', await p.evaluate(() => { const s = document.querySelector('.sheet'); return s.scrollHeight - s.scrollTop - s.clientHeight < 4 })); await p.context().close()
})
for (const [n, size, big] of [['te', [384, 780], 0], ['te360big', [360, 600], 2]]) await run(n, async () => {
  const p = await open(10, size); await demo(p, 'తెలుగు'); await p.evaluate(() => { const k = Object.keys(localStorage).find(k => /"textScale"/.test(localStorage[k])); window.__k = k })
  if (big) { await p.t('.tab >> nth=3'); await p.evaluate(() => scrollTo(0, 9999)); await p.getByText('సెట్టింగ్స్').last().tap(); await p.w(700); await p.t('.seg >> nth=1 >> button >> nth=2'); await p.evaluate(() => scrollTo(0, 60)); await p.w(400); await p.shot(`15-${n}-settings`); await p.evaluate(() => window.saraBack()); await p.w(500); await p.t('.tab >> nth=0') }
  for (let i = 0; i < 4 && await p.locator('.lid-top:not([disabled])').count(); i++) { await p.locator('.lid-top:not([disabled])').first().tap(); await p.w(5600) }
  await p.evaluate(() => document.querySelector('.feel3')?.scrollIntoView({ block: 'center' })); await p.w(300); await p.shot(`15-${n}-home`)
  await p.evaluate(() => document.querySelector('.more').scrollIntoView({ block: 'center' })); await p.t('.more button >> nth=2'); await p.t('.btn.small >> nth=0'); await p.evaluate(() => document.querySelector('.sheet').scrollTo(0, 260)); await p.w(400); await p.shot(`15-${n}-reminder`)
  ok(`15 ${n}: no word breaks in its button`, await p.evaluate(() => [...document.querySelectorAll('.seg button')].every(e => e.scrollWidth <= e.clientWidth + 1))); await p.context().close()
})
await b.close()
