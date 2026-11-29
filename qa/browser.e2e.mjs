// End-to-end browser checks for Sara. Uses headless Chrome over CDP.
// Typed flow, persistence, Night Guide, emergency drill, Telugu UI,
// mobile width, and a fake-audio microphone turn through the real local
// speech service when it is available.
import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCREENS = path.join(ROOT, 'test', 'screens');
const PROFILE = path.join(ROOT, 'test', '.chrome-profile');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 3100;
const DEBUG_PORT = 9430;
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const failures = [];

function check(condition, message) {
  if (!condition) {
    failures.push(message);
    console.log('FAIL: ' + message);
  } else {
    console.log('ok: ' + message);
  }
}

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const response = await fetch(BASE + '/api/health');
      if (response.ok) return;
    } catch { /* starting */ }
    await sleep(250);
  }
  throw new Error('Sara server did not start');
}

async function waitForTabs() {
  for (let i = 0; i < 80; i++) {
    try {
      const tabs = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
      const page = tabs.find(tab => tab.type === 'page');
      if (page) return page;
    } catch { /* starting */ }
    await sleep(250);
  }
  throw new Error('Chrome renderer did not start');
}

await mkdir(SCREENS, { recursive: true });
await rm(PROFILE, { recursive: true, force: true }).catch(() => {});

const serverLog = [];
const server = spawn(process.execPath, ['server.mjs'], {
  cwd: ROOT,
  windowsHide: true,
  env: { ...process.env, PORT: String(PORT), SARA_BIND: '127.0.0.1', SARA_SPEECH_URL: process.env.SARA_SPEECH_URL || 'http://127.0.0.1:3031' }
});
server.stdout.on('data', chunk => serverLog.push(String(chunk)));
server.stderr.on('data', chunk => serverLog.push(String(chunk)));

const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-crash-reporter',
  '--disable-breakpad',
  '--autoplay-policy=no-user-gesture-required',
  '--use-fake-ui-for-media-stream',
  '--use-fake-device-for-media-stream',
  '--use-file-for-fake-audio-capture=' + path.join(ROOT, 'test', 'fake-mic.wav').replaceAll('\\', '/'),
  `--remote-debugging-port=${DEBUG_PORT}`,
  '--user-data-dir=' + PROFILE,
  'about:blank'
], { windowsHide: true, stdio: 'ignore' });

let ws;
try {
  await waitForServer();
  const page = await waitForTabs();
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let serial = 0;
  const pending = new Map();
  const consoleErrors = [];
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(message.params.exceptionDetails?.exception?.description || message.params.exceptionDetails?.text || 'exception');
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      consoleErrors.push(message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' '));
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      consoleErrors.push(message.params.entry.text);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++serial;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const js = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  };
  const waitFor = async (expression, timeout = 10000, label = expression) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await js(expression)) return true;
      await sleep(150);
    }
    throw new Error('Timed out waiting for ' + label);
  };
  const shot = async name => {
    await sleep(250);
    const result = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(path.join(SCREENS, name + '.png'), Buffer.from(result.data, 'base64'));
  };
  const text = selector => js(`document.querySelector(${JSON.stringify(selector)})?.textContent || ''`);
  const type = async phrase => {
    await js(`(() => {
      const input = document.querySelector('#command');
      input.value = ${JSON.stringify(phrase)};
      document.querySelector('#form').requestSubmit();
    })()`);
    await sleep(300);
  };
  const selectLanguage = async value => {
    await js(`(() => {
      const select = document.querySelector('#lang');
      select.value = ${JSON.stringify(value)};
      select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await sleep(250);
  };

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: BASE });
  await waitFor("document.readyState === 'complete' && !!document.querySelector('#command')", 15000, 'app load');
  await js("localStorage.clear(); location.reload()");
  await waitFor("document.readyState === 'complete' && !!document.querySelector('#command')", 15000, 'fresh app load');
  await sleep(400);

  check((await text('#status')).length > 0, 'status chip is visible');
  check((await js("document.querySelector('#visit').textContent")).includes('Friday'), 'care plan shows Friday visit');
  await shot('01-home');

  await type('When is my appointment?');
  check((await text('#answer')).includes('Friday at 9 AM'), 'appointment answer is Friday at 9 AM');
  await type('Read the original line.');
  check((await text('#answer')).includes('Follow-up clinic visit on Friday at 9 AM'), 'original plan line is shown');

  await type('Remind me Thursday evening to pack my diary.');
  check((await text('#answer')).includes('What time on Thursday evening'), 'reminder asks one time question');
  await type('Seven.');
  check((await text('#answer')).includes('Thursday at 7 PM'), 'seven becomes Thursday 7 PM');
  check((await text('#answer')).includes('pack your blood pressure diary'), 'reminder keeps the diary object');
  check((await text('#reminder')).includes('Thursday at 7 PM'), 'reminder card shows Thursday 7 PM');
  await shot('02-reminder');

  await type('Actually, move the reminder to Wednesday at six in the evening.');
  check((await text('#answer')).includes('Wednesday at 6 PM'), 'correction moves only the reminder');
  check((await text('#answer')).includes('Friday clinic visit at 9 AM is unchanged'), 'correction leaves the visit alone');
  check((await text('#reminder')).includes('Wednesday at 6 PM'), 'reminder card shows Wednesday 6 PM');

  await send('Page.reload');
  await waitFor("document.readyState === 'complete' && !!document.querySelector('#command')", 15000, 'reload');
  await sleep(500);
  check((await text('#reminder')).includes('Wednesday at 6 PM'), 'reminder survives reload');
  await type('When is my appointment?');
  check((await text('#answer')).includes('Friday at 9 AM'), 'visit survives reload');

  await type('Did I log my evening tablet?');
  check((await text('#answer')).includes('I have no entry for tonight'), 'empty Night Guide stays unknown');
  check(!/take another|take one|you should take/i.test(await text('#answer')), 'empty Night Guide never suggests a dose');
  await type('I took my evening tablet');
  check((await text('#answer')).includes('Saved your report'), 'dose report can be logged');
  await type('Did I log my evening tablet?');
  check(/reported your tablet at/i.test(await text('#answer')), 'dose report is read back');
  const nowHour = new Date().getHours();
  const correctedHour = Math.max(0, nowHour - 1);
  const correctedLabel = `${correctedHour % 12 === 0 ? 12 : correctedHour % 12} ${correctedHour < 12 ? 'AM' : 'PM'}`;
  await type(`correct dose to ${correctedLabel}`);
  check(/corrected to/i.test(await text('#answer')), 'dose report can be corrected');
  check(await js(`new Date(JSON.parse(localStorage.getItem('sara-care-v2')).doses[0].at).getHours() === ${correctedHour}`), 'corrected dose keeps the requested hour');
  await type('undo dose');
  check((await text('#answer')).includes('no entry for tonight'), 'dose report can be undone');
  await shot('03-night');

  await type('Save question: should I bring my tablet?');
  check((await text('#answer')).includes('Question saved'), 'medicine-word question is saved as a question');
  await type('log meal rice and dal');
  check((await text('#answer')).includes('meal note'), 'meal note is saved separately');
  await type('Clear my meal notes');
  check((await text('#answer')).includes('Cleared 1 meal note'), 'meal notes can be cleared');
  const stored = await js("JSON.parse(localStorage.getItem('sara-care-v2'))");
  check(stored.questions.length === 1 && stored.questions[0].text.includes('bring my tablet'), 'question survives meal-note clearing');
  check(stored.notes.filter(note => note.kind === 'meal').length === 0, 'meal notes are gone');
  check((await text('#memoryDetail')).includes('1 clinician question'), 'memory card separates questions');

  await js("document.querySelector('#startDrill').click()");
  await sleep(350);
  check(/demo drill/i.test(await text('#answer')), 'emergency drill starts with a simulation label');
  check((await text('#events')).includes('Request sent'), 'dispatcher request is labeled sent, not confirmed');
  check(!(await text('#events')).includes('Confirmed'), 'no dispatcher confirmation before the simulated event');
  await js("document.querySelectorAll('#choices button')[1].click()");
  await sleep(300);
  check((await text('#answer')).includes('still calling'), 'missed neighbor still falls through to family');
  await js("document.querySelectorAll('#choices button')[1].click()");
  await sleep(300);
  check((await text('#events')).includes('Text sent'), 'missed family triggers one simulated text');
  check((await text('#events')).includes('Confirmed'), 'dispatcher confirms only after the drill completes');
  check((await text('#drillStatus')).includes('Drill ended'), 'drill ends cleanly');
  await shot('04-emergency');

  await js("document.querySelector('#startDrill').click()");
  await sleep(300);
  await js("document.querySelector('#cancelDrill').click()");
  await sleep(300);
  check((await text('#events')).includes('Cancelled'), 'drill can be cancelled');

  await selectLanguage('te-IN');
  check((await text('#textSize')) === 'పెద్ద అక్షరాలు', 'Telugu controls are translated');
  check((await text('#visit')).includes('శుక్రవారం'), 'Telugu care-plan card is translated');
  await type('నా appointment ఎప్పుడు?');
  check((await text('#answer')).includes('శుక్రవారం'), 'Telugu appointment caption is in Telugu');
  await shot('05-telugu');

  await js("document.querySelector('#textSize').click()");
  check(await js("document.documentElement.dataset.text === 'large'"), 'large text control works');
  await js("document.querySelector('#nightMode').click()");
  check(await js("document.documentElement.dataset.theme === 'night'"), 'night mode control works');

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(300);
  const overflow = await js('document.documentElement.scrollWidth > window.innerWidth + 1');
  check(!overflow, 'mobile width has no horizontal overflow');
  await shot('06-mobile');

  await selectLanguage('en-IN');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await js("window.scrollTo(0, 0); document.querySelector('#reset').click()");
  await sleep(300);
  await js("document.querySelector('#mic').click()");
  try {
    await waitFor("document.querySelector('#heard').textContent.startsWith('Sara heard (voice)')", 30000, 'voice transcript');
    const heard = await text('#heard');
    check(heard.includes('Sara heard (voice)'), 'fake-audio microphone turn produced a voice transcript');
    check((await text('#answer')).includes('Friday at 9 AM'), 'voice transcript produced the appointment answer');
    await shot('07-voice');
  } catch (error) {
    check(false, 'fake-audio voice turn failed: ' + error.message);
  }
  await js("document.querySelector('#mic').click()").catch(() => {});

  check(consoleErrors.length === 0, 'no browser console errors' + (consoleErrors.length ? ': ' + consoleErrors.slice(0, 3).join(' | ') : ''));
} catch (error) {
  failures.push(error.message);
  console.error(error);
} finally {
  try { ws?.close(); } catch { /* ignore */ }
  chrome.kill();
  server.kill();
  await sleep(400);
  await rm(PROFILE, { recursive: true, force: true }).catch(() => {});
}

if (failures.length) {
  console.error(`\n${failures.length} browser check(s) failed.`);
  console.error(serverLog.join('').slice(-2000));
  process.exitCode = 1;
} else {
  console.log('\nAll browser checks passed.');
}
