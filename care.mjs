const days = [
  ['Sunday','ఆదివారం'], ['Monday','సోమవారం'], ['Tuesday','మంగళవారం'],
  ['Wednesday','బుధవారం'], ['Thursday','గురువారం'], ['Friday','శుక్రవారం'], ['Saturday','శనివారం']
];
const hours = [
  ['twelve','పన్నెండు'], ['one','ఒకటి'], ['two','రెండు'], ['three','మూడు'],
  ['four','నాలుగు'], ['five','ఐదు'], ['six','ఆరు'], ['seven','ఏడు'], ['eight','ఎనిమిది'],
  ['nine','తొమ్మిది'], ['ten','పది'], ['eleven','పదకొండు']
];
export const initial = () => ({reminder:null, dose:null, notes:[], pending:null, events:[], stage:0});
export const dateKey = d => [d.getFullYear(), d.getMonth()+1, d.getDate()].join('-');
export function formatDate(timestamp,lang) {
  return new Date(timestamp).toLocaleString(lang,{weekday:'long',hour:'numeric',minute:'2-digit'});
}
function parseTime(t, previous) {
  const period = /\bp\.?\s?m\b|evening|night|సాయంత్ర|రాత్రి/.test(t) ? 'pm'
    : /\ba\.?\s?m\b|morning|ఉదయం/.test(t) ? 'am' : previous?.period;
  const digits = t.match(/\b(\d{1,2})(?:[:.](\d{2}))?\b/);
  const spoken = hours.findIndex(([en,te]) => new RegExp('\\b'+en+'\\b').test(t) || t.includes(te));
  const hour = digits ? Number(digits[1]) : spoken >= 0 ? spoken || 12 : previous?.hour;
  const minute = digits ? Number(digits[2] || 0) : previous?.minute || 0;
  const day = days.findIndex(([en,te]) => t.includes(en.toLowerCase()) || t.includes(te));
  return {day:day < 0 ? previous?.day : day, hour, minute, period};
}
export function respond(state, input, lang='en-IN', now=new Date()) {
  const t=input.trim().toLowerCase().replace(/[’‘]/g,"'");
  const say=(en,te)=>lang.startsWith('te')?te:en;
  if (/^(cancel|never mind|రద్దు)/.test(t)) {
    state.pending=null;
    state.stage=0;
    return say('Cancelled. Your saved care plan is unchanged.','రద్దు చేశాను. మీ సంరక్షణ ప్రణాళిక అలాగే ఉంది.');
  }
  if (/ambulance|అంబులెన్స్|అంబులెన్సు/.test(t)) {
    if (/already|don't|do not|వద్దు|ఇప్పటికే/.test(t)) {
      return say('I will not start another simulation.','మరో అనుకరణ ప్రారంభించను.');
    }
    if (/call|send|need|పిల|కావాలి|కాల్/.test(t)) {
      state.pending=null;
      state.stage=1;
      state.events=['Dispatcher contacted · simulation only'];
      return say('Demo only. Simulated dispatcher contacted first. Now calling Lakshmi. Say neighbor answered or neighbor missed.','ఇది డెమో. ముందుగా అత్యవసర కేంద్రాన్ని సంప్రదించినట్లు చూపిస్తున్నాను. లక్ష్మికి కాల్ చేస్తున్నాను. పొరుగువారు స్పందించారు లేదా స్పందించలేదు అని చెప్పండి.');
    }
    return say('For this simulation say “call an ambulance”.','డెమో కోసం అంబులెన్స్ పిలువు అని చెప్పండి.');
  }
  if (state.stage) {
    const missed=/missed|no answer|స్పందించలేదు/.test(t);
    const answered=/answered|స్పందించారు/.test(t);
    if (!missed && !answered) return say('Say answered or missed to continue the simulation.','డెమో కొనసాగించడానికి స్పందించారు లేదా స్పందించలేదు అని చెప్పండి.');
    if(state.stage===1) {
      state.events.push(missed?'Neighbor missed the call':'Neighbor answered and agreed to visit','Family call attempted');
      state.stage=2;
      return say('Now calling the chosen family member. Say family answered or family missed.','ఇప్పుడు కుటుంబ సభ్యుడికి కాల్ చేస్తున్నాను. స్పందించారు లేదా స్పందించలేదు అని చెప్పండి.');
    }
    state.events.push(missed?'Family missed call · one simulated text sent':'Family answered · spoken update delivered');
    state.stage=0;
    return say('Simulation complete. Ambulance dispatch is unconfirmed.','డెమో పూర్తయింది. అంబులెన్స్ బయలుదేరినట్లు నిర్ధారణ కాలేదు.');
  }
  if (/what.*reminder|read.*reminder|show.*reminder|రిమైండర్ ఎప్పుడు/.test(t)) {
    return state.reminder ? formatDate(state.reminder.when,lang) : say('No packing reminder is set.','రిమైండర్ ఇంకా లేదు.');
  }
  if (/remind|reminder|move it|change it|గుర్తు|రిమైండర్/.test(t) || state.pending) {
    const part=parseTime(t,state.pending);
    if(part.hour!==undefined && (part.hour<1 || part.hour>12 || part.minute>59)) {
      state.pending={day:part.day};
      return say('Please repeat the time, including AM or PM.','దయచేసి సమయం ఉదయమా సాయంత్రమా చెప్పండి.');
    }
    state.pending=part;
    if(part.day===undefined) return say('Which day should I remind you to pack your diary?','డైరీ సర్దుకోమని ఏ రోజు గుర్తు చేయాలి?');
    if(!part.hour) return say('What time should I remind you?','ఏ సమయానికి గుర్తు చేయాలి?');
    if(!part.period) return say('Is that morning or evening?','అది ఉదయమా లేక సాయంత్రమా?');
    const due=new Date(now);
    due.setHours(part.hour%12 + (part.period==='pm'?12:0),part.minute,0,0);
    due.setDate(due.getDate()+((part.day-due.getDay()+7)%7));
    if(due<=now) due.setDate(due.getDate()+7);
    state.reminder={when:due.getTime(),done:false};
    state.pending=null;
    const date=formatDate(due,lang);
    return say('Packing reminder saved for '+date+'. Your clinic visit is Friday at 9 AM.',date+' డైరీ సర్దుకోమని గుర్తు చేస్తాను. మీ క్లినిక్ అపాయింట్మెంట్ శుక్రవారం ఉదయం తొమ్మిది గంటలకు.');
  }
  if (/undo|remove.*log|లాగ్ తొలగించు/.test(t)) {
    state.dose=null;
    return say('Dose entry cleared. Today’s dose is now unknown.','నమోదు తొలగించాను. ఈ రోజు మందు తీసుకున్నారో తెలియదు.');
  }
  if (/^(?:sara[, ]+)?(?:i took my (?:evening )?(?:medicine|tablet)|log my dose|mark dose taken|మందు తీసుకున్నాను)[.! ]*$/.test(t)) {
    if(state.dose && dateKey(new Date(state.dose))===dateKey(now)) return say('A dose is already logged for today.','ఈ రోజు మందు ఇప్పటికే నమోదు అయింది.');
    state.dose=now.getTime();
    return say('Saved your report that you took your evening medicine.','మీరు సాయంత్రం మందు తీసుకున్నట్లు నమోదు చేశాను.');
  }
  if (/tablet|medicine|dose|night guide|మందు|మాత్ర/.test(t)) {
    const logged=state.dose && dateKey(new Date(state.dose))===dateKey(now);
    return logged?say('You reported taking it at ','మీరు మందు తీసుకున్నట్లు నమోదు చేసిన సమయం ')+new Date(state.dose).toLocaleTimeString(lang,{hour:'numeric',minute:'2-digit'}):say('I have no dose entry for tonight. The log cannot tell whether you took it.','ఈ రాత్రికి నమోదు లేదు. మీరు మందు తీసుకున్నారో లేదో నాకు తెలియదు.');
  }
  if (/original|source|read.*plan|అసలు|ప్రణాళిక/.test(t)) return say('Your sample plan says: follow-up Friday at 9 AM. Bring your blood pressure diary.','మీ నమూనా ప్రణాళిక ప్రకారం శుక్రవారం ఉదయం తొమ్మిది గంటలకు క్లినిక్‌కి రండి. బీపీ డైరీ తీసుకురండి.');
  if (/sample report|lab report|రిపోర్ట్/.test(t)) return say('Your fictional report says “Sample collected Monday.” This is the day the sample was taken. Ask your clinician what the results mean for your care.','మీ నమూనా రిపోర్టులో సోమవారం శాంపిల్ తీసుకున్నారు అని ఉంది. ఫలితాల గురించి మీ డాక్టర్‌ను అడగండి.');
  if (/^log meal |^set goal |^remember allergy |^భోజనం నమోదు |^లక్ష్యం నమోదు /.test(t)) {
    state.notes.push(input.trim());
    return say('Saved to your personal notes. Say “read my notes” to hear them.','మీ నోట్స్‌లో నమోదు చేశాను. నా నోట్స్ అని అడగండి.');
  }
  if (/read my notes|నా నోట్స్/.test(t)) return state.notes.join('. ') || say('No notes saved yet.','ఇంకా నోట్స్ లేవు.');
  if (/forget.*notes|clear.*notes|నోట్స్ తొలగించు/.test(t)) {
    state.notes=[];
    return say('Your personal notes and saved questions are cleared.','మీ నోట్స్ మరియు ప్రశ్నలు తొలగించాను.');
  }
  if (/appointment|clinic|follow.up|visit|అపాయింట్|క్లినిక్|thursday|friday|శుక్రవారం|గురువారం/.test(t)) return say('Your clinic visit is Friday at 9 AM. Bring your blood pressure diary.','మీ క్లినిక్ అపాయింట్మెంట్ శుక్రవారం ఉదయం తొమ్మిది గంటలకు. బీపీ డైరీ తీసుకురండి.');
  if (/^save (a )?question|^ప్రశ్న నమోదు/.test(t)) {
    const question=input.replace(/^save (a )?question[: ]*|^ప్రశ్న నమోదు[: ]*/i,'').trim();
    if(!question) return say('Say save question, followed by the question for your doctor.','ప్రశ్న నమోదు అని చెప్పి మీ ప్రశ్న కూడా చెప్పండి.');
    state.notes.push(question);
    return say('Question saved for your clinic visit.','మీ ప్రశ్న నమోదు చేశాను.');
  }
  if (/my questions|నా ప్రశ్న/.test(t)) return state.notes.join('. ') || say('No questions saved yet.','ఇంకా ప్రశ్నలు నమోదు కాలేదు.');
  return say('I can check the appointment, set a packing reminder, or read your dose log. Which would you like?','అపాయింట్మెంట్, డైరీ రిమైండర్ లేదా మందుల నమోదు గురించి అడగండి.');
}
