import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';

const adb = (...args) => execFileSync('adb', args, {encoding:'utf8'}).trim();
const pkg = 'org.saracare.home.qa';
if (process.env.SARA_QA_FRAMES)
  adb('shell','am','start','-W','-n',pkg+'/org.saracare.home.CaptureActivity');
const pid = adb('shell','pidof',pkg);
assert.match(adb('shell', 'dumpsys', 'package', pkg), /android.permission.MODIFY_AUDIO_SETTINGS: granted=true/,
  'The installed APK must allow WebView to open the Android microphone.');
assert.match(pid, /^\d+$/, 'Start the separate phoneQa app before running these checks.');
const port = adb('forward','tcp:0','localabstract:webview_devtools_remote_'+pid);
const pages = await (await fetch('http://localhost:'+port+'/json/list')).json();
const page = pages.find(p=>p.url==='http://localhost:3227/' && p.type==='page');
assert.ok(page, 'Sara QA page is open');
const ws=new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject});
let seq=0;
const waiting=new Map();
ws.onmessage=e=>{let m=JSON.parse(e.data);if(waiting.has(m.id)){waiting.get(m.id)(m);waiting.delete(m.id)}};
const rpc=async(method,params={})=>{
  const id=++seq;
  const result=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{waiting.delete(id);reject(Error(method+' timed out'))},10000);
    waiting.set(id,m=>{clearTimeout(timer);m.error?reject(Error(m.error.message)):resolve(m.result)});
  });
  ws.send(JSON.stringify({id,method,params}));return result;
};
const js=async expression=>{const r=await rpc('Runtime.evaluate',{expression,replMode:true,returnByValue:true,awaitPromise:true,userGesture:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
  return r.result.value;
};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.env.SARA_QA_FRAMES;
let frame=0;
const shot=async()=>{
  if(!output)return;
  await mkdir(output,{recursive:true});
  await js("document.querySelector('.conversation').scrollIntoView({block:'start'})");
  await sleep(180);
  adb('shell','run-as',pkg,'rm','-f','cache/capture.png');
  adb('shell','am','start','--activity-single-top','-n',pkg+'/org.saracare.home.CaptureActivity','--ez','frame','true');
  for (let i=0; i<50; i++) {
    if (adb('shell','run-as',pkg,'ls','cache').split(/\s+/).includes('capture.png')) break;
    await sleep(100);
  }
  const png = execFileSync('adb',['exec-out','run-as',pkg,'cat','cache/capture.png'],{maxBuffer:8*1024*1024});
  assert.equal(png.readUInt32BE(0),0x89504e47);
  await writeFile(path.join(output,String(++frame).padStart(2,'0')+'.png'),png);
};
const input=async phrase=>{
  await js("document.querySelector('#command').value="+JSON.stringify(phrase)+";document.querySelector('#form').requestSubmit()");
  return js("document.querySelector('#answer').textContent");
};
const state=()=>js("JSON.parse(localStorage.getItem('sara-care-v2'))");
const lang=value=>js("document.querySelector('#lang').value="+JSON.stringify(value)+";document.querySelector('#lang').dispatchEvent(new Event('change'))");
const verify=(condition,label)=>{assert.ok(condition,label);console.log('PASS '+label)};
try {
  await js("localStorage.clear();location.reload()");await sleep(900);
  verify(await js("document.documentElement.lang==='te' && !document.querySelector('#handsFree').checked && document.querySelector('#mic').getAttribute('aria-pressed')==='false'"),'Quiet Telugu launch');
  console.log('Android on-device recognizer available:',await js('SaraPhone.hasRecognizer()'));
  verify((await input('సారా, ఈ రోజు సాయంత్రం నా ప్లాన్‌లో ఏ మందు ఉంది?')).includes('5 మి.గ్రా.'),'Typed Telugu active prescription');await shot();
  await input('వేసుకున్నాను');
  let s=await state();const time=s.doses[0]?.at;
  verify(s.doses.length===1 && Math.abs(time-await js('Date.now()'))<8000,'One current patient report');await shot();
  await input('వేసుకున్నాను');verify((await state()).doses.length===1,'Duplicate suppressed');
  await js('location.reload()');await sleep(800);
  await input('నేను మందు వేసుకున్నానని ఎప్పుడు చెప్పాను?');
  s=await state();verify(s.lastIntent==='dose-query' && s.doses.length===1 && s.doses[0].at===time,'Reported time survived reload');await shot();
  verify((await input('నా appointment ఎప్పుడు?')).includes('9'),'Typed mixed-language appointment');
  await lang('en-IN');
  verify((await input('When is my appointment?')).includes('Friday at 9 AM'),'English appointment');
  verify((await input('Read the original line')).includes('Follow-up clinic visit'),'Appointment source line');
  verify((await input('Explain my eGFR')).includes('72'),'Sample lab explanation');
  await input('save meal: fictional lunch');await input('remember allergy: fictional pollen');
  verify((await input('Tell me my allergies')).includes('fictional pollen') && !(await state()).lastReply.includes('lunch'),'Allergy-only recall');
  await input('Remind me Thursday evening to pack my diary');await input('Seven');
  await input('Actually, move the reminder to Wednesday at six in the evening');
  verify((await js("document.querySelector('#reminder').textContent")).includes('Wednesday'),'Moved reminder');
  verify((await input('When is my appointment?')).includes('Friday at 9 AM'),'Doctor appointment preserved');
  await input('I took a blue tablet');verify((await state()).lastIntent==='dose-clarify' && (await state()).doses.length===1,'Unclear tablet requires clarification');
  await js("let f=document.querySelector('#setupFamily');f.value='priya';f.dispatchEvent(new Event('change'))");
  let reply=await input('Sara, help. I’m having trouble breathing.');
  verify(reply.includes('Live location unavailable') && (await state()).emergency.drill.events[0].key==='dispatcher-request','Drill begins with simulated dispatch and location disclosure');await shot();
  reply=await input('My neighbor answered the call');
  verify(reply.includes('Hello Lakshmi') && reply.includes('daughter Priya'),'Answered neighbour hears scripted explanation and daughter is next');await shot();
  reply=await input('My daughter did not answer');
  s=await state();verify(s.emergency.drill.events.filter(e=>e.key==='family-text').length===1 && reply.includes('No ambulance has been dispatched'),'One simulated family text and spoken drill conclusion');await shot();
  await input('Sara, help. I’m having trouble breathing.');await input('neighbor missed');
  verify((await state()).emergency.drill.stage==='family','Missed neighbour still advances to family');
  await input('cancel');
  await js("document.querySelector('#textSize').click()");
  verify(await js("document.documentElement.dataset.text==='large' && document.documentElement.scrollWidth===innerWidth"),'Large text fits the physical phone width');
  // Exercise recording and playback through the app with a generated stream.
  // This QA package has its own Android data directory and never opens the hardware mic.
  await js("window.dispatchEvent(new Event('sara-background'))");
  const waitFor = async (expression, timeout = 30000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await js(expression)) return;
      await sleep(200);
    }
    throw Error('Timed out waiting for ' + expression);
  };
  await js("window.qaEvents=[]; const handler=window.saraPhoneEvent;window.saraPhoneEvent=(token,kind,text)=>{qaEvents.push(kind);handler(token,kind,text)}");
  await js("document.querySelector('#replay').click()");
  await waitFor("qaEvents.includes('played') || qaEvents.includes('playback-error')");
  console.log('Native English replay:', await js("qaEvents.at(-1)"));
  await js("window.dispatchEvent(new Event('sara-background'));navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('QA denial','NotAllowedError')};document.querySelector('#mic').click()");
  await waitFor("document.querySelector('#notice').textContent.includes('denied')");
  verify(await js("document.querySelector('#mic').getAttribute('aria-pressed')==='false'"),'Injected microphone denial returns to idle');
  await js("window.qaCtx=new AudioContext();await qaCtx.resume();navigator.mediaDevices.getUserMedia=async()=>qaCtx.createMediaStreamDestination().stream;window.qaEvents=[];document.querySelector('#mic').click()");
  await waitFor("document.querySelector('#notice').textContent.includes('did not catch')");
  verify(await js("qaEvents.length===0 && document.querySelector('#mic').getAttribute('aria-pressed')==='false'"),'Synthetic silence ends without speech');
  // A low rumble from a generated oscillator is background noise, with no words.
  await js("navigator.mediaDevices.getUserMedia=async()=>{const dst=qaCtx.createMediaStreamDestination(),osc=qaCtx.createOscillator(),gain=qaCtx.createGain();osc.frequency.value=85;gain.gain.value=.004;osc.connect(gain).connect(dst);osc.start();osc.stop(qaCtx.currentTime+1);return dst.stream};document.querySelector('#mic').click()");
  await waitFor("document.querySelector('#notice').textContent.includes('did not catch') && document.querySelector('#mic').getAttribute('aria-pressed')==='false'");
  verify(await js('qaEvents.length===0'), 'Low-level synthetic noise produces no spoken reply');
  const runClip = async (file, expected, label) => {
    const clip=(await readFile(new URL('../test/'+file,import.meta.url))).toString('base64');
    await js("window.qaClip=await qaCtx.decodeAudioData(Uint8Array.from(atob("+JSON.stringify(clip)+"),c=>c.charCodeAt(0)).buffer);navigator.mediaDevices.getUserMedia=async()=>{const dst=qaCtx.createMediaStreamDestination(),src=qaCtx.createBufferSource();src.buffer=qaClip;src.connect(dst);src.start(qaCtx.currentTime+0.4);return dst.stream};document.querySelector('#mic').click()");
    await waitFor("document.querySelector('#heard').textContent.includes("+JSON.stringify(label)+") && JSON.parse(localStorage.getItem('sara-care-v2')).lastIntent==="+JSON.stringify(expected));
    console.log('PASS prerecorded '+file+': '+await js("document.querySelector('#heard').textContent"));
    await js("window.dispatchEvent(new Event('sara-background'))");
  };
  await runClip('speech-sample.wav','appointment','(voice)');
  await lang('te-IN');
  await runClip('medicine/te-plan.flac','prescription','(వాయిస్)');
  await js("await qaCtx.close()");
} finally { ws.close();adb('forward','--remove','tcp:'+port); }
