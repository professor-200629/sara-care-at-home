import {initial,respond,formatDate,dateKey} from './care.mjs';
import {recordTurn,transcribe} from './audio.mjs';
const $=id=>document.getElementById(id);
const key='sara-care-demo-1';
let state=initial();
try {
  const saved=JSON.parse(localStorage.getItem(key));
  if(saved && Array.isArray(saved.notes)) Object.assign(state,saved,{pending:null,stage:0,events:[]});
} catch {}
let session=false;
let recognizer=null;
let generation=0;
let emptyTurns=0;
let lastAnswer='';
let localVoice=false;
let recording=null;
const engine=window.SpeechRecognition || window.webkitSpeechRecognition;
const synth=window.speechSynthesis;
const lang=()=>$('lang').value;
const te=()=>lang()==='te-IN';
function persist(){
  try {localStorage.setItem(key,JSON.stringify(state));}
  catch {$('notice').textContent='Storage is unavailable. This session will not be saved.';}
}
const phrases=[
  ['When is my appointment?','నా appointment ఎప్పుడు?'],
  ['Remind me Thursday evening','గురువారం సాయంత్రం గుర్తు చేయి'],
  ['Seven','ఏడు'],
  ['Read the original line','అసలు ప్రణాళిక చదువు'],
  ['Did I log my tablet?','మందు నమోదు చేశానా?'],
  ['I took my evening medicine','మందు తీసుకున్నాను'],
  ['Call an ambulance','అంబులెన్స్ పిలువు']
];
function buttons(box,items) {
  box.replaceChildren();
  for(const title of items){
    const b=document.createElement('button');
    b.textContent=title;
    b.onclick=()=>submit(title);
    box.append(b);
  }
}
function draw(){
  $('reminder').textContent=state.reminder?formatDate(state.reminder.when,lang()):'No reminder set';
  $('remdetail').textContent=state.reminder?(state.reminder.done?'Reminder delivered in this open session.':'Pack your diary · alerts while Sara is open.'):'Ask Sara to remind you the evening before.';
  $('dose').textContent=state.dose && dateKey(new Date(state.dose))===dateKey(new Date())?'Reported at '+new Date(state.dose).toLocaleTimeString(lang(),{hour:'numeric',minute:'2-digit'}):'No dose entry today';
  $('help').hidden=!state.events.length;
  $('events').replaceChildren();
  for(const line of state.events){
    const li=document.createElement('li');
    li.textContent=line;
    $('events').append(li);
  }
  const options=state.stage===1?['Neighbor answered','Neighbor missed']:state.stage===2?['Family answered','Family missed']:[];
  buttons($('choices'),te()&&options.length?['స్పందించారు','స్పందించలేదు']:options);
  buttons($('examples'),phrases.map(pair=>pair[te()?1:0]));
  $('mic').textContent=session?'End conversation':te()?'సంభాషణ ప్రారంభించు':'Start conversation';
}
function stopRecognition(){
  recording?.abort();
  recording=null;
  if(!recognizer)return;
  const previous=recognizer;
  recognizer=null;
  previous.onend=null;
  previous.onerror=null;
  previous.onresult=null;
  previous.abort();
}
function stop(message){
  generation++;
  session=false;
  stopRecognition();
  synth?.cancel();
  $('status').textContent='Ready';
  if(message)$('notice').textContent=message;
  draw();
}
function listen(){
  if(!session || recognizer || recording)return;
  if(localVoice && navigator.mediaDevices && window.MediaRecorder){
    const task=new AbortController();
    recording=task;
    recordTurn(()=>{
      $('status').textContent='Listening';
      $('notice').textContent='Local speech engine · speak a short phrase.';
    },task.signal).then(async blob=>{
      if(task.signal.aborted)return;
      $('status').textContent='Transcribing';
      const text=await transcribe(blob,lang(),task.signal);
      if(task.signal.aborted)return;
      recording=null;
      submit(text);
    }).catch(error=>{
      if(!task.signal.aborted)stop(error.message);
    });
    return;
  }
  if(!engine){stop('Speech recognition unavailable. Try Chrome with microphone access or use the sample phrases.');return;}
  const r=new engine();
  recognizer=r;
  r.lang=lang();
  r.continuous=false;
  r.interimResults=false;
  r.onstart=()=>{
    $('status').textContent='Listening';
    $('notice').textContent=te()?'ఇప్పుడు మాట్లాడండి.':'Listening. Speak naturally, or say “stop”.';
  };
  r.onresult=e=>{
    const first=e.results[0][0];
    if(first.confidence>0 && first.confidence<0.45){
      stopRecognition();
      speak(te()?'మళ్లీ చెప్పండి.':'I missed that. Please say it again.');
      return;
    }
    emptyTurns=0;
    submit(first.transcript);
  };
  r.onerror=e=>stop('Microphone: '+e.error+'. Start again or try a sample phrase.');
  r.onend=()=>{
    recognizer=null;
    if(session && ++emptyTurns<3)setTimeout(listen,200);
    else stop('Conversation paused. Start again when ready.');
  };
  try {r.start();} catch {stop('Microphone could not start. Check browser permissions.');}
}
function speak(line){
  stopRecognition();
  const token=++generation;
  synth?.cancel();
  $('answer').textContent=line;
  lastAnswer=line;
  const resume=()=>{
    if(token!==generation)return;
    $('status').textContent=session?'Listening':'Ready';
    if(session)setTimeout(()=>{if(token===generation)listen();},250);
  };
  if(!synth){resume();return;}
  const utterance=new SpeechSynthesisUtterance(line);
  utterance.lang=lang();
  const voice=synth.getVoices().find(v=>v.lang.replace('_','-').startsWith(lang().slice(0,2)));
  if(voice)utterance.voice=voice;
  else if(te()){
    $('notice').textContent='Telugu audio depends on an installed Telugu voice. Captions are available.';
    resume();
    return;
  }
  utterance.rate=0.94;
  utterance.onend=resume;
  utterance.onerror=()=>{if(token===generation){$('notice').textContent='Speech playback unavailable. Read the caption.';resume();}};
  $('status').textContent='Speaking';
  synth.speak(utterance);
}
function submit(raw){
  const text=raw.trim();
  if(!text)return;
  $('heard').textContent='“'+text+'”';
  if(/^(stop|ఆపు)$/i.test(text)){stop('Conversation ended.');return;}
  if(/^(repeat|మళ్లీ చెప్పు)$/i.test(text)&&lastAnswer){speak(lastAnswer);return;}
  const answer=respond(state,text,lang());
  persist();
  draw();
  speak(answer);
}
$('mic').onclick=async()=>{
  if(session){stop('Conversation ended.');return;}
  if(!window.isSecureContext){stop('Microphone access needs HTTPS or localhost.');return;}
  generation++;
  synth?.cancel();
  session=true;
  emptyTurns=0;
  draw();
  const checkToken=generation;
  try {localVoice=(await (await fetch('/api/speech')).json()).status==='ready';}catch{localVoice=false;}
  if(checkToken!==generation||!session)return;
  listen();
};
$('lang').onchange=()=>{
  stop(te()?'తెలుగులో మాట్లాడండి.':'English selected.');
  $('answer').textContent=te()?'ఏ విషయం తెలుసుకోవాలి?':'What would you like to check?';
  $('heard').textContent=te()?'“నా appointment ఎప్పుడు?” అని అడగండి.':'Try “When is my appointment?”';
};
$('form').onsubmit=e=>{
  e.preventDefault();
  submit($('command').value);
  $('command').value='';
};
$('reset').onclick=()=>{
  stop();
  state=initial();
  persist();
  draw();
  lastAnswer='';
  $('answer').textContent='What would you like to check?';
  $('heard').textContent='Try “When is my appointment?”';
  $('notice').textContent='Fictional care space reset.';
};
setInterval(()=>{
  if(state.reminder && !state.reminder.done && Date.now()>=state.reminder.when){
    state.reminder.done=true;
    persist();
    draw();
    speak(te()?'మీ బీపీ డైరీ సర్దుకునే సమయం.':'It is time to pack your blood pressure diary.');
  }
},1000);
draw();
