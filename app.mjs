import {
  initial, respond, migrate, reconcileReminders, expire, formatWhen, visitDate,
  dateKey, activePrescriptionFor, emergencyContacts, originalLine, EMERGENCY_OPTIONS
} from './care.mjs';
import { recordTurn, transcribe, AudioError, microphoneSupported } from './audio.mjs';

const NEW_KEY = 'sara-care-v2';
const OLD_KEY = 'sara-care-demo-1';
const $ = id => document.getElementById(id);
const androidApp = navigator.userAgent.includes(' SaraAndroid/');
const phone = androidApp ? window.SaraPhone : null;
let phonePlayback = null;
const synth = window.speechSynthesis;
const SpeechEngine = window.SpeechRecognition || window.webkitSpeechRecognition;

const PHRASES = [
  { en: 'When is my appointment?', te: 'నా appointment ఎప్పుడు?' },
  { en: 'Read the original line.', te: 'అసలు ప్రణాళిక చదువు.' },
  { en: 'Remind me Thursday evening.', te: 'గురువారం సాయంత్రం గుర్తు చేయి.' },
  { en: 'Did I log my evening tablet?', te: 'నా సాయంత్రం మాత్ర నమోదు చేశానా?' },
  { en: 'Save question: should I bring my tablet?', te: 'ప్రశ్న నమోదు: నా మాత్ర తీసుకురావాలా?' },
  { en: 'What does eGFR mean?', te: 'eGFR అంటే ఏమిటి?' }
];

const I18N = {
  en: {
    skip: 'Skip to content', tag: 'Care at home', voiceLanguage: 'Voice language',
    largeText: 'Large text', nightMode: 'Night mode',
    kicker: 'AMMA’S CARE SPACE · FICTIONAL DEMO', title: 'Your evening check-in',
    subtitle: 'Talk through your care plan, one question at a time.',
    disclaimer: 'Sara does not diagnose, prescribe or change your doctor’s treatment. Use fictional information only.',
    voiceCompanion: 'VOICE COMPANION', ready: 'Ready',
    heardDefault: 'Try “When is my appointment?”', engineChecking: 'Checking local voice…',
    noticeDefault: 'Allow microphone access once to begin, or type below.',
    typeLabel: 'Type a question for Sara', send: 'Send',
    carePlan: 'YOUR CARE PLAN', atAGlance: 'At a glance',
    visitLabel: '01 · Clinic follow-up', visitDetail: 'Bring your blood pressure diary.',
    reminderLabel: '02 · Packing reminder', reminderDetail: 'Ask Sara to remind you the evening before.',
    reviewNeeded: 'Review needed after the prescription change.',
    savedLabel: '03 · Last saved result', nothingSaved: 'Nothing saved yet',
    sourceDetail: 'Sara will show the original plan line when you ask.',
    planLineLabel: 'Read the sample care plan', memoryLabel: '04 · What Sara remembers',
    deleteData: 'Delete my demo data',
    nightKicker: 'QUIET NIGHT GUIDE · SELF-REPORTED', nightTitle: 'Tonight’s care, without advice',
    nightSubtitle: 'Sara shows what you reported. It never tells you to take another dose.',
    doseLabel: 'Evening tablet', doseDetail: 'A missing entry stays unknown.',
    rxLabel: 'Current sample prescription', labLabel: 'Sample lab report',
    emergencyKicker: 'SIMULATED EMERGENCY · NO REAL CALLS', emergencyTitle: 'Help at home',
    emergencyIntro: 'Choose fictional contacts and what Sara may share. Every call and text in this demo is simulated.',
    neighborLabel: 'Trusted neighbor', familyLabel: 'Son or daughter', shareLegend: 'Sara may share',
    shareName: 'Your name', shareReason: 'That you asked for help', shareLocation: 'Your fictional location',
    saveSetup: 'Save emergency setup', startDrill: 'Start simulated drill', cancelDrill: 'Cancel drill',
    drillTitle: 'Drill status',
    drillFine: 'Statuses are simulated. “Request sent” does not mean an ambulance is coming. No real emergency service is contacted.',
    offlineTitle: 'What works offline',
    offlineBody: 'The app shell and saved plan work offline after the first visit. The local voice model needs a one-time download. Reminder alerts only fire while Sara is open. Browser speech recognition may use the internet and the browser maker’s service.',
    footer: 'Fictional patient · Prototype · Not a medical device', reset: 'Reset demo',
    consentTitle: 'Choose how Sara listens',
    consentBody: 'The local voice engine processes audio on the computer running Sara. Browser speech recognition may send audio to your browser maker’s online service. You can also type instead.',
    consentLocal: 'Wait for local voice', consentBrowser: 'Use browser voice', consentType: 'Type instead',
    consentFine: 'You can change this choice by resetting the demo or clearing site data.',
    startConversation: 'Start conversation', endConversation: 'End conversation',
    listening: 'Listening', transcribing: 'Transcribing', speaking: 'Speaking',
    localReady: 'Local voice ready', localLoading: 'Loading local voice model…',
    localUnavailable: 'Local voice unavailable', browserVoice: 'Browser voice',
    checkingVoice: 'Checking the local voice model…',
    micDenied: 'Microphone permission was denied. Allow it in browser settings.',
    insecure: 'Microphone access needs HTTPS or localhost. You can type below.',
    noMicSupport: 'This browser has no microphone recognition. You can type below.',
    noSpeech: 'I did not catch that. Start the conversation again.',
    retry: 'I missed that. One short retry…',
    serviceError: 'The voice service is unavailable. Please type below.',
    ttsError: 'Speech playback is unavailable. Read the caption.',
    noTeluguVoice: 'No Telugu voice is installed on this device. The Telugu answer is shown as text.',
    ended: 'Conversation ended. Start again when ready.',
    reminderDue: 'It is time to pack your blood pressure diary.',
    reminderMissed: 'The reminder time passed while Sara was closed. It is shown as missed, not newly due.',
    reminderDone: 'Reminder delivered in this open session.',
    savedReminder: 'Reminder saved', savedDose: 'Dose report saved', savedQuestion: 'Question saved', savedNote: 'Note saved',
    nothingSaved: 'Nothing saved yet', noReminder: 'No reminder set',
    memoryEmpty: 'No saved demo data.', memorySummary: 'notes, clinician questions, dose reports and reminders are stored only in this browser.',
    setupSaved: 'Emergency setup saved. This is a simulation.',
    storageUnavailable: 'Storage is unavailable. This session will not be saved.',
    drillStarted: 'Simulated drill started from the button. No real call was made.',
    deleteConfirm: 'Press again to delete all local demo data.', dataDeleted: 'Local demo data deleted. The fictional care plan remains.',
    languageChanged: 'Language changed. Start the conversation again.',
    heardVoice: 'Sara heard (voice)', heardTyped: 'Typed', heardButton: 'Button',
    status_requestSent: 'Request sent', status_confirmed: 'Confirmed', status_agreed: 'Agreed to go',
    status_answered: 'Answered', status_missed: 'Missed', status_textSent: 'Text sent',
    status_cancelled: 'Cancelled', status_timedOut: 'Timed out',
    drillActiveNeighbor: 'Waiting for the neighbor. Say “neighbor answered” or “neighbor missed”, or say “cancel”.',
    drillActiveFamily: 'Waiting for the family member. Say “family answered” or “family missed”, or say “cancel”.',
    drillEnded: 'Drill ended. No real call was made.',
    tapToAnswer: 'Tap an answer or say it aloud',
    setupSummary: 'Sara would contact the simulated dispatcher first, then {neighbor}, then {family}.',
    shareNone: 'no personal details', shareNameShort: 'name', shareReasonShort: 'reason for help', shareLocationShort: 'fictional location',
    doseReported: 'Reported at {time}', doseNone: 'No entry for tonight', doseUnknown: 'A missing entry is unknown. Sara will not suggest another dose.',
    doseReportedDetail: 'This is your report, not a confirmation that you took it.',
    rxDetailFallback: 'This is fictional demo data. Ask your clinician before changing any medicine.',
    labDetailFallback: 'eGFR is an estimate of kidney filtering. General information only — ask your clinician what it means for you.',
    memoryLine: '{notes} notes · {questions} clinician questions · {doses} dose reports · {reminders} reminders',
    callAmbulance: 'call an ambulance'
  },
  te: {
    skip: 'ముఖ్య భాగానికి వెళ్లు', tag: 'ఇంట్లో సంరక్షణ', voiceLanguage: 'వాయిస్ భాష',
    largeText: 'పెద్ద అక్షరాలు', nightMode: 'రాత్రి మోడ్',
    kicker: 'అమ్మ సంరక్షణ ప్రదేశం · కల్పిత డెమో', title: 'మీ సాయంత్రం చెక్-ఇన్',
    subtitle: 'ఒక్కో ప్రశ్నగా మీ సంరక్షణ ప్రణాళిక గురించి మాట్లాడండి.',
    disclaimer: 'సారా నిర్ధారణ చేయదు, మందులు సూచించదు, డాక్టర్ చికిత్సను మార్చదు. కల్పిత సమాచారం మాత్రమే ఉపయోగించండి.',
    voiceCompanion: 'వాయిస్ సహాయకుడు', ready: 'సిద్ధం',
    heardDefault: '“నా appointment ఎప్పుడు?” అని అడగండి.', engineChecking: 'లోకల్ వాయిస్ తనిఖీ…',
    noticeDefault: 'ప్రారంభించడానికి ఒకసారి మైక్రోఫోన్ అనుమతి ఇవ్వండి, లేదా కింద టైప్ చేయండి.',
    typeLabel: 'సారాకు ప్రశ్న టైప్ చేయండి', send: 'పంపు',
    carePlan: 'మీ సంరక్షణ ప్రణాళిక', atAGlance: 'ఒక్క చూపులో',
    visitLabel: '01 · క్లినిక్ ఫాలో-అప్', visitDetail: 'మీ బీపీ డైరీ తీసుకురండి.',
    reminderLabel: '02 · డైరీ గుర్తు', reminderDetail: 'ముందు రోజు సాయంత్రం గుర్తు చేయమని సారాను అడగండి.',
    reviewNeeded: 'ప్రిస్క్రిప్షన్ మార్పు తర్వాత సమీక్ష అవసరం.',
    savedLabel: '03 · చివరిగా సేవ్ చేసినది', nothingSaved: 'ఇంకా ఏమీ సేవ్ చేయలేదు',
    sourceDetail: 'అడిగినప్పుడు సారా అసలు ప్రణాళిక లైన్ చూపిస్తుంది.',
    planLineLabel: 'నమూనా సంరక్షణ ప్రణాళిక చదువు', memoryLabel: '04 · సారా గుర్తుంచుకున్నది',
    deleteData: 'నా డెమో డేటా తొలగించు',
    nightKicker: 'ప్రశాంత రాత్రి గైడ్ · స్వయం నివేదిక', nightTitle: 'సలహా ఇవ్వకుండా ఈ రాత్రి సంరక్షణ',
    nightSubtitle: 'మీరు నమోదు చేసినది మాత్రమే చూపిస్తాను. మరో మందు తీసుకోమని ఎప్పుడూ చెప్పను.',
    doseLabel: 'సాయంత్రం మాత్ర', doseDetail: 'నమోదు లేకపోతే అది తెలియదు.',
    rxLabel: 'ప్రస్తుత నమూనా ప్రిస్క్రిప్షన్', labLabel: 'నమూనా ల్యాబ్ రిపోర్ట్',
    emergencyKicker: 'అనుకరణ అత్యవసరం · నిజమైన కాల్స్ లేవు', emergencyTitle: 'ఇంట్లో సహాయం',
    emergencyIntro: 'కల్పిత పరిచయాలను, సారా ఏమి పంచుకోవాలో ఎంచుకోండి. ఈ డెమోలో ప్రతి కాల్, సందేశం అనుకరణ మాత్రమే.',
    neighborLabel: 'నమ్మకమైన పొరుగువారు', familyLabel: 'కుమారుడు లేదా కుమార్తె', shareLegend: 'సారా పంచుకోవచ్చు',
    shareName: 'మీ పేరు', shareReason: 'మీరు సహాయం అడిగారని', shareLocation: 'మీ కల్పిత చిరునామా',
    saveSetup: 'అత్యవసర సెటప్ సేవ్ చేయి', startDrill: 'అనుకరణ డ్రిల్ ప్రారంభించు', cancelDrill: 'డ్రిల్ రద్దు',
    drillTitle: 'డ్రిల్ స్థితి',
    drillFine: 'స్థితులు అనుకరణ. “అభ్యర్థన పంపబడింది” అంటే అంబులెన్స్ వస్తోందని కాదు. నిజమైన అత్యవసర సేవను సంప్రదించము.',
    offlineTitle: 'ఆఫ్‌లైన్‌లో ఏమి పనిచేస్తుంది',
    offlineBody: 'మొదటి సందర్శన తర్వాత యాప్ షెల్, సేవ్ చేసిన ప్రణాళిక ఆఫ్‌లైన్‌లో పనిచేస్తాయి. లోకల్ వాయిస్ మోడల్‌కు ఒకసారి డౌన్‌లోడ్ కావాలి. సారా తెరిచి ఉన్నప్పుడే గుర్తులు మోగుతాయి. బ్రౌజర్ స్పీచ్ ఇంటర్నెట్, బ్రౌజర్ కంపెనీ సేవను ఉపయోగించవచ్చు.',
    footer: 'కల్పిత రోగి · ప్రోటోటైప్ · వైద్య పరికరం కాదు', reset: 'డెమో రీసెట్',
    consentTitle: 'సారా ఎలా వినాలో ఎంచుకోండి',
    consentBody: 'సారా నడుస్తున్న కంప్యూటర్‌లో లోకల్ వాయిస్ ఆడియోను ప్రాసెస్ చేస్తుంది. బ్రౌజర్ స్పీచ్ మీ ఆడియోను బ్రౌజర్ కంపెనీ ఆన్‌లైన్ సేవకు పంపవచ్చు. టైప్ కూడా చేయవచ్చు.',
    consentLocal: 'లోకల్ వాయిస్ కోసం వేచి ఉండు', consentBrowser: 'బ్రౌజర్ వాయిస్ ఉపయోగించు', consentType: 'టైప్ చేస్తాను',
    consentFine: 'డెమో రీసెట్ లేదా సైట్ డేటా తొలగించి ఈ ఎంపికను మార్చవచ్చు.',
    startConversation: 'సంభాషణ ప్రారంభించు', endConversation: 'సంభాషణ ముగించు',
    listening: 'వింటున్నాను', transcribing: 'అనువదిస్తున్నాను', speaking: 'మాట్లాడుతున్నాను',
    localReady: 'లోకల్ వాయిస్ సిద్ధం', localLoading: 'లోకల్ వాయిస్ మోడల్ లోడ్ అవుతోంది…',
    localUnavailable: 'లోకల్ వాయిస్ అందుబాటులో లేదు', browserVoice: 'బ్రౌజర్ వాయిస్',
    checkingVoice: 'లోకల్ వాయిస్ మోడల్ తనిఖీ…',
    micDenied: 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతించండి.',
    insecure: 'మైక్రోఫోన్‌కు HTTPS లేదా localhost కావాలి. కింద టైప్ చేయవచ్చు.',
    noMicSupport: 'ఈ బ్రౌజర్‌లో మైక్రోఫోన్ గుర్తింపు లేదు. కింద టైప్ చేయవచ్చు.',
    noSpeech: 'మాట వినిపించలేదు. సంభాషణ మళ్లీ ప్రారంభించండి.',
    retry: 'వినిపించలేదు. ఒకసారి మళ్లీ ప్రయత్నిస్తున్నాను…',
    serviceError: 'వాయిస్ సేవ అందుబాటులో లేదు. కింద టైప్ చేయండి.',
    ttsError: 'వాయిస్ ప్లేబ్యాక్ అందుబాటులో లేదు. క్యాప్షన్ చదవండి.',
    noTeluguVoice: 'ఈ పరికరంలో తెలుగు వాయిస్ లేదు. తెలుగు సమాధానం టెక్స్ట్‌గా చూపుతున్నాను.',
    ended: 'సంభాషణ ముగిసింది. సిద్ధమైనప్పుడు మళ్లీ ప్రారంభించండి.',
    reminderDue: 'మీ బీపీ డైరీ సర్దుకునే సమయం.',
    reminderMissed: 'సారా మూసి ఉన్నప్పుడు గుర్తు సమయం గడిచింది. పాత గుర్తును కొత్తదిగా చెప్పను.',
    reminderDone: 'ఈ సెషన్‌లో గుర్తు చేయబడింది.',
    savedReminder: 'గుర్తు సేవ్ అయింది', savedDose: 'మందు నమోదు సేవ్ అయింది', savedQuestion: 'ప్రశ్న సేవ్ అయింది', savedNote: 'నోట్ సేవ్ అయింది',
    nothingSaved: 'ఇంకా ఏమీ సేవ్ చేయలేదు', noReminder: 'గుర్తు లేదు',
    memoryEmpty: 'సేవ్ చేసిన డెమో డేటా లేదు.', memorySummary: 'నోట్స్, డాక్టర్ ప్రశ్నలు, మందు నమోదులు, గుర్తులు ఈ బ్రౌజర్‌లో మాత్రమే ఉంటాయి.',
    setupSaved: 'అత్యవసర సెటప్ సేవ్ అయింది. ఇది అనుకరణ.',
    storageUnavailable: 'స్టోరేజ్ అందుబాటులో లేదు. ఈ సెషన్ సేవ్ కాదు.',
    drillStarted: 'బటన్ నుండి అనుకరణ డ్రిల్ ప్రారంభమైంది. నిజమైన కాల్ చేయలేదు.',
    deleteConfirm: 'అన్ని లోకల్ డెమో డేటాను తొలగించాలంటే మళ్లీ నొక్కండి.', dataDeleted: 'లోకల్ డెమో డేటా తొలగించబడింది. కల్పిత ప్రణాళిక అలాగే ఉంది.',
    languageChanged: 'భాష మారింది. సంభాషణను మళ్లీ ప్రారంభించండి.',
    heardVoice: 'సారా విన్నది (వాయిస్)', heardTyped: 'టైప్ చేసినది', heardButton: 'బటన్',
    status_requestSent: 'అభ్యర్థన పంపబడింది', status_confirmed: 'నిర్ధారించబడింది', status_agreed: 'వెళ్లడానికి అంగీకరించారు',
    status_answered: 'స్పందించారు', status_missed: 'స్పందించలేదు', status_textSent: 'సందేశం పంపబడింది',
    status_cancelled: 'రద్దు చేయబడింది', status_timedOut: 'సమయం ముగిసింది',
    drillActiveNeighbor: 'పొరుగువారి ప్రతిస్పందన కోసం వేచి ఉన్నాను. “పొరుగువారు స్పందించారు” లేదా “స్పందించలేదు” అని చెప్పండి, లేదా “రద్దు” అనండి.',
    drillActiveFamily: 'కుటుంబ సభ్యుల ప్రతిస్పందన కోసం వేచి ఉన్నాను. “కుటుంబ సభ్యులు స్పందించారు” లేదా “స్పందించలేదు” అని చెప్పండి, లేదా “రద్దు” అనండి.',
    drillEnded: 'డ్రిల్ ముగిసింది. నిజమైన కాల్ చేయలేదు.',
    tapToAnswer: 'సమాధానం నొక్కండి లేదా బిగ్గరగా చెప్పండి',
    setupSummary: 'సారా మొదట అనుకరణ డిస్పాచర్‌ను, తర్వాత {neighbor}, తర్వాత {family} సంప్రదిస్తుంది.',
    shareNone: 'వ్యక్తిగత వివరాలు ఏవీ లేవు', shareNameShort: 'పేరు', shareReasonShort: 'సహాయ కారణం', shareLocationShort: 'కల్పిత చిరునామా',
    doseReported: '{time}కి నమోదు చేయబడింది', doseNone: 'ఈ రాత్రికి నమోదు లేదు', doseUnknown: 'నమోదు లేకపోతే అది తెలియదు. మరో మందు తీసుకోమని సారా సూచించదు.',
    doseReportedDetail: 'ఇది మీ మాట, తీసుకున్నారని నిర్ధారణ కాదు.',
    rxDetailFallback: 'ఇది కల్పిత డెమో డేటా. మందు మార్చే ముందు మీ డాక్టర్‌ను అడగండి.',
    labDetailFallback: 'eGFR మూత్రపిండాల వడపోత అంచనా. ఇది సాధారణ సమాచారం — మీకు దాని అర్థం ఏమిటో డాక్టర్‌ను అడగండి.',
    memoryLine: '{notes} నోట్స్ · {questions} డాక్టర్ ప్రశ్నలు · {doses} మందు నమోదులు · {reminders} గుర్తులు',
    callAmbulance: 'అంబులెన్స్ పిలువు'
  }
};

let state = loadState();
let lang = (localStorage.getItem('sara-lang') || (androidApp ? 'te-IN' : 'en-IN')) === 'te-IN' ? 'te-IN' : 'en-IN';
let session = false;
let speaking = false;
let player = null;
function clearPlayer() {
  if (!player) return;
  player.pause();
  URL.revokeObjectURL(player.src);
  player = null;
}
let listening = false;
let localVoice = false;
let recognizer = null;
let recording = null;
let generation = 0;
let retries = 0;
let voices = [];
let speechInfo = { status: 'unknown' };
let deleting = false;
let deleteTimer = null;

state.lang = lang;

function readJson(key) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

function loadState() {
  const raw = readJson(NEW_KEY) || readJson(OLD_KEY);
  const next = migrate(raw, new Date());
  reconcileReminders(next, new Date());
  return next;
}

function persist() {
  try { localStorage.setItem(NEW_KEY, JSON.stringify(state)); }
  catch { $('notice').textContent = t('storageUnavailable'); }
}

function t(key) {
  return (I18N[lang.startsWith('te') ? 'te' : 'en'] || I18N.en)[key] || I18N.en[key] || key;
}

function tf(key, values) {
  return Object.entries(values).reduce((text, [name, value]) => text.replaceAll(`{${name}}`, String(value)), t(key));
}

function todayDose() {
  return [...state.doses].reverse().find(d => dateKey(new Date(d.at)) === dateKey(new Date()));
}

function applyStaticLang() {
  document.documentElement.lang = lang.startsWith('te') ? 'te' : 'en';
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-placeholder]')) node.placeholder = t(node.dataset.i18nPlaceholder);
  for (const node of document.querySelectorAll('[data-i18n-aria]')) node.setAttribute('aria-label', t(node.dataset.i18nAria));
  $('lang').value = lang;
  $('command').placeholder = lang.startsWith('te') ? 'సారాను అడగండి…' : 'Ask Sara…';
  $('answer').textContent = lang.startsWith('te') ? 'ఏ విషయం తెలుసుకోవాలి?' : 'What would you like to check?';
  $('heard').textContent = t('heardDefault');
}

function drawExamples() {
  const box = $('examples');
  box.replaceChildren();
  for (const phrase of PHRASES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = lang.startsWith('te') ? phrase.te : phrase.en;
    button.onclick = () => submit(button.textContent, 'typed');
    box.append(button);
  }
}

function drawSetup() {
  const neighbor = $('setupNeighbor');
  const family = $('setupFamily');
  const option = (contact) => `${contact.name} · ${contact.relation[lang.startsWith('te') ? 'te' : 'en']}`;
  neighbor.replaceChildren(...EMERGENCY_OPTIONS.neighbor.map(c => new Option(option(c), c.id, false, c.id === state.emergency.setup.neighborId)));
  family.replaceChildren(...EMERGENCY_OPTIONS.family.map(c => new Option(option(c), c.id, false, c.id === state.emergency.setup.familyId)));
  $('shareName').checked = state.emergency.setup.share.name;
  $('shareReason').checked = state.emergency.setup.share.reason;
  $('shareLocation').checked = state.emergency.setup.share.location;
  const { neighbor: n, family: f } = emergencyContacts(state.emergency.setup);
  const share = [];
  if (state.emergency.setup.share.name) share.push(t('shareNameShort'));
  if (state.emergency.setup.share.reason) share.push(t('shareReasonShort'));
  if (state.emergency.setup.share.location) share.push(t('shareLocationShort'));
  $('setupSummary').textContent = tf('setupSummary', { neighbor: n.name, family: f.name }) +
    ` ${lang.startsWith('te') ? 'పంచుకునేది' : 'Shared'}: ${share.length ? share.join(', ') : t('shareNone')}.`;
}

function badge(status) {
  const map = {
    'request-sent': 'requestSent', confirmed: 'confirmed', agreed: 'agreed', answered: 'answered',
    missed: 'missed', 'text-sent': 'textSent', cancelled: 'cancelled', 'timed-out': 'timedOut'
  };
  return t('status_' + (map[status] || status));
}

function drawDrill() {
  const drill = state.emergency.drill;
  const panel = $('drill');
  const events = $('events');
  const choices = $('choices');
  const start = $('startDrill');
  const cancel = $('cancelDrill');
  const hasDrill = Boolean(drill && drill.events?.length);
  panel.hidden = !hasDrill;
  start.disabled = Boolean(drill?.active);
  cancel.hidden = !drill?.active;
  events.replaceChildren();
  choices.replaceChildren();
  if (!hasDrill) return;

  for (const event of drill.events) {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.className = `badge ${event.status}`;
    span.textContent = badge(event.status);
    const text = document.createElement('span');
    text.textContent = event[lang.startsWith('te') ? 'te' : 'en'];
    li.append(span, text);
    events.append(li);
  }

  if (drill.active) {
    $('drillStatus').textContent = drill.stage === 'neighbor' ? t('drillActiveNeighbor') : t('drillActiveFamily');
    const { neighbor, family } = emergencyContacts(state.emergency.setup);
    const person = drill.stage === 'neighbor' ? neighbor : family;
    const prefix = drill.stage === 'neighbor'
      ? (lang.startsWith('te') ? 'పొరుగువారు' : 'Neighbor')
      : (lang.startsWith('te') ? 'కుటుంబ సభ్యులు' : 'Family');
    const answers = [
      { say: `${drill.stage} answered`, label: `${person.name}: ${lang.startsWith('te') ? 'స్పందించారు' : 'answered'}` },
      { say: `${drill.stage} missed`, label: `${person.name}: ${lang.startsWith('te') ? 'స్పందించలేదు' : 'missed'}` }
    ];
    for (const answer of answers) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = answer.label;
      button.onclick = () => submit(answer.say, 'typed');
      choices.append(button);
    }
    const hint = document.createElement('p');
    hint.className = 'fine';
    hint.textContent = `${prefix} · ${t('tapToAnswer')}`;
    choices.append(hint);
  } else {
    $('drillStatus').textContent = t('drillEnded');
  }
}

function draw() {
  const now = new Date();
  $('visit').textContent = formatWhen(visitDate(now).getTime(), lang);
  $('planline').textContent = lang.startsWith('te')
    ? '“శుక్రవారం ఉదయం 9 గంటలకు క్లినిక్ ఫాలో-అప్. మీ బీపీ డైరీ తీసుకురండి. ప్రస్తుత ప్రిస్క్రిప్షన్ కింద చూడండి.”'
    : '“Follow-up Friday at 9 AM. Bring your blood pressure diary. See your current prescription below.”';

  const reminders = [...state.reminders].sort((a, b) => a.when - b.when);
  const reminder = reminders.find(r => !r.done) || reminders.at(-1);
  $('reminder').textContent = reminder ? formatWhen(reminder.when, lang) : t('noReminder');
  $('remdetail').textContent = reminder
    ? (reminder.missed ? t('reminderMissed') : reminder.done ? t('reminderDone') : reminder.text[lang.startsWith('te') ? 'te' : 'en'])
    : t('reminderDetail');
  $('remreview').hidden = !reminder?.review;

  const dose = todayDose();
  $('dose').textContent = dose ? tf('doseReported', { time: new Date(dose.at).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }) }) : t('doseNone');
  $('doseDetail').textContent = dose ? t('doseReportedDetail') : t('doseUnknown');

  const rx = activePrescriptionFor(state);
  $('rx').textContent = rx.title[lang.startsWith('te') ? 'te' : 'en'];
  $('rxDetail').textContent = rx.items[0][lang.startsWith('te') ? 'te' : 'en'];

  const lab = state.labReport.items[0];
  $('lab').textContent = `${lab.term} ${lab.value} · ${state.labReport.date}`;
  $('labDetail').textContent = t('labDetailFallback');

  const counts = {
    notes: state.notes.length,
    questions: state.questions.length,
    doses: state.doses.length,
    reminders: state.reminders.length
  };
  $('memoryDetail').textContent = (state.notes.length || state.questions.length || state.doses.length || state.reminders.length)
    ? `${tf('memoryLine', counts)} ${t('memorySummary')}`
    : t('memoryEmpty');

  let saved = t('nothingSaved');
  if (['reminder-save', 'reminder-move'].includes(state.lastIntent) && reminders.length) saved = `${t('savedReminder')}: ${formatWhen(reminders.at(-1).when, lang)}`;
  else if (['dose-log', 'dose-correct'].includes(state.lastIntent) && dose) saved = `${t('savedDose')}: ${new Date(dose.at).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' })}`;
  else if (state.lastIntent === 'question-save') saved = t('savedQuestion');
  else if (state.lastIntent === 'note-save') saved = t('savedNote');
  $('saved').textContent = saved;

  const topic = state.lastTopic;
  $('source').textContent = topic
    ? originalLine(topic, lang, state)
    : t('sourceDetail');

  if (androidApp) {
    $('appVoiceControls').hidden = false;
    $('handsFreeLabel').textContent = lang.startsWith('te') ? 'సమాధానం తర్వాత మళ్లీ విను' : 'Listen again after each reply';
    $('replay').textContent = lang.startsWith('te') ? 'మళ్లీ వినండి' : 'Hear reply again';
    $('replay').disabled = !state.lastReply;
  }
  $('mic').textContent = session ? t('endConversation') : t('startConversation');
  if (androidApp && !session && !$('handsFree').checked)
    $('mic').textContent = lang.startsWith('te') ? 'మాట్లాడండి' : 'Speak to Sara';
  $('mic').setAttribute('aria-pressed', String(session));
  $('voiceEngine').textContent = speechInfo.status === 'unavailable' && phone?.hasRecognizer()
    ? (lang.startsWith('te') ? 'ఫోన్ వాయిస్' : 'On-device voice')
    : speechInfo.status === 'ready'
    ? t('localReady')
    : speechInfo.status === 'loading'
      ? t('localLoading')
      : speechInfo.status === 'unavailable'
        ? t('localUnavailable')
        : t('engineChecking');

  drawExamples();
  drawSetup();
  drawDrill();
}

function setStatus(key) { $('status').textContent = t(key); }

function loadVoices() {
  voices = synth ? synth.getVoices() : [];
}

function stopRecognition() {
  if (recording) {
    recording.abort();
    recording = null;
  }
  if (recognizer) {
    const previous = recognizer;
    recognizer = null;
    previous.onend = null;
    previous.onerror = null;
    previous.onresult = null;
    try { previous.abort(); } catch { /* already stopped */ }
  }
  listening = false;
}

function stop(message) {
  phonePlayback = null;
  phone?.cancel();
  clearPlayer();
  generation++;
  session = false;
  speaking = false;
  stopRecognition();
  synth?.cancel();
  setStatus('ready');
  if (message) $('notice').textContent = message;
  draw();
}

function speak(text) {
  if (!text) return;
  clearPlayer();
  synth?.cancel();
  stopRecognition();
  phone?.cancel();
  const token = ++generation;
  speaking = true;
  setStatus('speaking');
  if (androidApp) $('notice').textContent = t('speaking');
  $('answer').textContent = text;
  const done = () => {
    if (token !== generation) return;
    speaking = false;
    setStatus('ready');
    if (androidApp && !session && $('notice').textContent === t('speaking')) $('notice').textContent = t('ready');
    if (session) setTimeout(() => {
      if (token === generation && session && !$('consent').open) listen();
    }, 750);
  };
  const localPlayback = async () => {
    if (token !== generation) return;
    try {
      const res = await fetch('/api/playback?lang=' + lang.slice(0, 2), { method: 'POST', body: text });
      if (!res.ok) throw new Error('playback');
      const blob = await res.blob();
      if (token !== generation) return;
      player = new Audio(URL.createObjectURL(blob));
      player.onended = () => { if (token === generation) { clearPlayer(); done(); } };
      player.onerror = () => { if (token === generation) { clearPlayer(); $('notice').textContent = t('ttsError'); done(); } };
      await player.play();
    } catch {
      if (token !== generation) return;
      clearPlayer();
      $('notice').textContent = t('ttsError');
      done();
    }
  };
  const deviceVoice = () => {
    if (token !== generation) return;
    clearPlayer();
    if (phone) {
      phonePlayback = { done, fallback: () => { $('notice').textContent = t('ttsError'); done(); } };
      phone.speak(token, lang, text);
      return;
    }
    const v = voices.find(x => x.lang.replace('_', '-').toLowerCase().startsWith(lang.slice(0, 2)));
    if (!synth || !v) { $('notice').textContent = t('ttsError'); done(); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.rate = 0.94; u.voice = v; u.onend = done;
    u.onerror = () => { $('notice').textContent = t('ttsError'); done(); };
    synth.speak(u);
  };
  // The natural local voice sounds best: use it first when the speech service has it ready.
  if (speechInfo.voice === 'ready') {
    naturalPlayback(token, text, done, deviceVoice);
    return;
  }
  if (phone) {
    phonePlayback = { done, fallback: localPlayback };
    phone.speak(token, lang, text);
    return;
  }
  const voice = voices.find(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang.slice(0, 2)));
  if (!synth || !voice) { localPlayback(); return; }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = 0.94;
  utterance.voice = voice;
  utterance.onend = done;
  utterance.onerror = localPlayback;
  synth.speak(utterance);
}

async function naturalPlayback(token, text, done, fallback) {
  try {
    const res = await fetch('/api/playback?lang=' + lang.slice(0, 2), { method: 'POST', body: text });
    if (!res.ok || res.headers.get('X-Sara-Voice') !== 'natural') throw new Error('voice');
    const blob = await res.blob();
    if (token !== generation) return;
    player = new Audio(URL.createObjectURL(blob));
    player.onended = () => { if (token === generation) { clearPlayer(); done(); } };
    player.onerror = () => { if (token === generation) fallback(); };
    await player.play();
  } catch {
    if (token === generation) fallback();
  }
}

function submit(raw, source = 'typed') {
  const text = String(raw || '').trim();
  if (!text) return;
  $('heard').textContent = `${t(source === 'voice' ? 'heardVoice' : source === 'button' ? 'heardButton' : 'heardTyped')}: “${text}”`;
  if (/^(stop|ఆపు)$/i.test(text)) { stop(t('ended')); return; }
  const priorReply = state.lastReply;
  let reply = respond(state, text, lang, new Date());
  if (source === 'voice' && state.lastIntent === 'fallback') {
    reply = lang.startsWith('te') ? 'మాట అర్థం కాలేదు. చిన్న వాక్యంతో మళ్లీ చెప్పండి.' : 'I did not understand. Please say it again in a short sentence.';
    if (androidApp) {
      state.lastReply = priorReply;
      stop(reply);
      return;
    }
    state.lastReply = reply;
  }
  if (androidApp && source === 'voice' && !$('handsFree').checked) session = false;
  retries = 0;
  persist();
  draw();
  speak(reply);
}

async function speechStatus() {
  try {
    const response = await fetch('/api/speech?lang=' + lang.slice(0, 2), { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (!response.ok) return { status: 'unavailable' };
    return await response.json();
  } catch { return { status: 'unavailable' }; }
}

function showConsent() {
  const dialog = $('consent');
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeConsent() {
  const dialog = $('consent');
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

async function chooseEngine() {
  speechInfo = await speechStatus();
  draw();
  if (speechInfo.status === 'ready' && microphoneSupported()) {
    localVoice = true;
    return true;
  }
  if (speechInfo.status === 'loading') {
    $('notice').textContent = t('localLoading');
    for (let attempt = 0; attempt < 26; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      if (!session) return false;
      speechInfo = await speechStatus();
      draw();
      if (speechInfo.status === 'ready') { localVoice = true; return true; }
      if (speechInfo.status === 'unavailable') break;
    }
  }
  localVoice = false;
  if (androidApp && phone?.hasRecognizer()) return true;
  if (androidApp) {
    $('notice').textContent = lang.startsWith('te') ? 'వాయిస్ కోసం USB ద్వారా సారా కంప్యూటర్‌కు కనెక్ట్ చేయండి.' : 'Connect to the Sara computer over USB for voice.';
    return false;
  }
  if (!microphoneSupported() && !SpeechEngine) {
    $('notice').textContent = t('noMicSupport');
    return false;
  }
  const consent = localStorage.getItem('sara-stt-consent');
  if (consent === 'browser') return true;
  if (consent === 'type') { $('notice').textContent = t('serviceError'); return false; }
  showConsent();
  return false;
}

async function startConversation() {
  if (session) { stop(t('ended')); return; }
  stop();
  if (!window.isSecureContext) { $('notice').textContent = t('insecure'); return; }
  generation++;
  const token = generation;
  session = true;
  retries = 0;
  $('notice').textContent = t('checkingVoice');
  draw();
  const ready = await chooseEngine();
  if (token !== generation || !session) return;
  if (ready) listen();
  else if ($('consent').open) speak(t('serviceError'));
  else { session = false; draw(); if (!androidApp) speak($('notice').textContent); }
}

function voiceFailure(key) {
  const message = t(key);
  stop(message);
  if (!androidApp) speak(message);
}

function startLocal(token) {
  const task = new AbortController();
  recording = task;
  listening = true;
  $('notice').textContent = t('checkingVoice');
  recordTurn(() => {
    if (token !== generation) return;
    setStatus('listening');
    $('notice').textContent = lang.startsWith('te') ? 'మైక్రోఫోన్ వింటోంది…' : 'Microphone listening…';
  }, task.signal).then(async blob => {
    if (token !== generation || !session) return;
    setStatus('transcribing');
    const text = await transcribe(blob, lang, task.signal);
    if (token !== generation || !session) return;
    recording = null;
    listening = false;
    submit(text, 'voice');
  }).catch(error => {
    if (token !== generation) return;
    recording = null;
    listening = false;
    const code = error instanceof AudioError ? error.code : 'service';
    if (code === 'aborted') return;
    if (androidApp && ['silent', 'empty'].includes(code)) { stop(t('noSpeech')); return; }
    if (code === 'denied') { voiceFailure('micDenied'); return; }
    if (code === 'microphone' || code === 'recording') {
      stop(lang.startsWith('te') ? 'మైక్రోఫోన్ ప్రారంభం కాలేదు. మరో యాప్ ఉపయోగిస్తే దాన్ని ఆపి మళ్లీ ప్రయత్నించండి.' : 'The microphone could not start. If another app is using it, close that app and try again.');
      return;
    }
    retries += 1;
    if (['silent', 'empty'].includes(code) && retries <= 1) {
      $('notice').textContent = t('retry');
      speak(t('retry'));
      return;
    }
    voiceFailure(code === 'silent' || code === 'empty' ? 'noSpeech' : 'serviceError');
  });
}

function startBrowser(token) {
  if (!SpeechEngine) { stop(t('noMicSupport')); return; }
  const recognizerInstance = new SpeechEngine();
  recognizer = recognizerInstance;
  listening = true;
  recognizerInstance.lang = lang;
  recognizerInstance.continuous = false;
  recognizerInstance.interimResults = false;
  recognizerInstance.maxAlternatives = 1;
  recognizerInstance.onstart = () => {
    if (token !== generation) return;
    setStatus('listening');
    $('notice').textContent = lang.startsWith('te') ? 'ఇప్పుడు మాట్లాడండి.' : 'Listening. Speak naturally, or type below.';
  };
  recognizerInstance.onresult = event => {
    if (token !== generation) return;
    const first = event.results?.[0]?.[0];
    const text = first?.transcript?.trim();
    recognizer = null;
    listening = false;
    if (!text) return;
    retries = 0;
    submit(text, 'voice');
  };
  recognizerInstance.onerror = event => {
    if (token !== generation) return;
    recognizer = null;
    listening = false;
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') { voiceFailure('micDenied'); return; }
    retries += 1;
    if (retries <= 1) {
      $('notice').textContent = t('retry');
      speak(t('retry'));
      return;
    }
    voiceFailure('noSpeech');
  };
  recognizerInstance.onend = () => {
    if (recognizer !== recognizerInstance) return;
    recognizer = null;
    listening = false;
    if (token !== generation || !session) return;
    if (retries < 1) {
      retries += 1;
      setTimeout(() => { if (token === generation && session && !$('consent').open) listen(); }, 500);
    } else {
      voiceFailure('noSpeech');
    }
  };
  try { recognizerInstance.start(); }
  catch { recognizer = null; listening = false; voiceFailure('micDenied'); }
}

function listen() {
  if (!session || recognizer || recording || speaking) return;
  const token = generation;
  if (localVoice) { startLocal(token); return; }
  if (phone) {
    listening = true;
    $('notice').textContent = t('checkingVoice');
    phone.listen(token, lang);
    return;
  }
  if (SpeechEngine) { startBrowser(token); return; }
  stop(t('noMicSupport'));
}

function saveSetup() {
  state.emergency.setup.neighborId = $('setupNeighbor').value;
  state.emergency.setup.familyId = $('setupFamily').value;
  state.emergency.setup.share = {
    name: $('shareName').checked,
    reason: $('shareReason').checked,
    location: $('shareLocation').checked
  };
  persist();
  draw();
  $('setupNotice').textContent = t('setupSaved');
}

function deleteLocalData() {
  if (!deleting) {
    deleting = true;
    $('deleteData').textContent = t('deleteConfirm');
    clearTimeout(deleteTimer);
    deleteTimer = setTimeout(() => { deleting = false; $('deleteData').textContent = t('deleteData'); }, 5000);
    return;
  }
  clearTimeout(deleteTimer);
  deleting = false;
  state = initial();
  state.lang = lang;
  try {
    localStorage.removeItem(NEW_KEY);
    localStorage.removeItem(OLD_KEY);
  } catch { /* storage unavailable */ }
  persist();
  stop();
  draw();
  $('deleteData').textContent = t('deleteData');
  $('notice').textContent = t('dataDeleted');
}

function resetDemo() {
  state = initial();
  state.lang = lang;
  try {
    localStorage.removeItem(NEW_KEY);
    localStorage.removeItem(OLD_KEY);
  } catch { /* storage unavailable */ }
  persist();
  stop();
  draw();
  $('notice').textContent = t('dataDeleted');
}

// The installed app opens quietly. A user can explicitly enable the conversation loop.
window.addEventListener('sara-background', () => stop());
$('replay').onclick = () => { stop(); speak(state.lastReply); };
$('handsFree').onchange = () => { stop(); draw(); };
if (phone) window.saraPhoneEvent = (token, kind, value) => {
  if (token !== generation) return;
  if (kind === 'played' || kind === 'playback-error') {
    const playback = phonePlayback;
    phonePlayback = null;
    if (kind === 'played') playback?.done(); else playback?.fallback();
    return;
  }
  if (!session) return;
  if (kind === 'listening' || kind === 'processing') {
    const status = kind === 'listening' ? 'listening' : 'transcribing';
    setStatus(status);
    $('notice').textContent = t(status);
    return;
  }
  listening = false;
  if (kind === 'result') { submit(value, 'voice'); return; }
  if (kind === 'unavailable') {
    stop(lang.startsWith('te') ? 'ఈ భాషకు ఫోన్‌లో స్పీచ్ అందుబాటులో లేదు. USB కనెక్ట్ చేయండి లేదా టైప్ చేయండి.' : 'Phone speech is unavailable for this language. Connect the Sara computer or type your question.');
    return;
  }
  voiceFailure(kind === 'denied' ? 'micDenied' : 'noSpeech');
};
// Wire controls.
$('mic').onclick = () => { startConversation(); };
$('form').onsubmit = event => {
  event.preventDefault();
  submit($('command').value, 'typed');
  $('command').value = '';
};
$('lang').onchange = () => {
  lang = $('lang').value === 'te-IN' ? 'te-IN' : 'en-IN';
  try { localStorage.setItem('sara-lang', lang); } catch { /* ignore */ }
  state.lang = lang;
  stop(t('languageChanged'));
  applyStaticLang();
  draw();
};
$('textSize').onclick = () => {
  const on = document.documentElement.dataset.text !== 'large';
  document.documentElement.dataset.text = on ? 'large' : 'normal';
  $('textSize').setAttribute('aria-pressed', String(on));
  try { localStorage.setItem('sara-text', on ? 'large' : 'normal'); } catch { /* ignore */ }
};
$('nightMode').onclick = () => {
  const on = document.documentElement.dataset.theme !== 'night';
  document.documentElement.dataset.theme = on ? 'night' : 'day';
  $('nightMode').setAttribute('aria-pressed', String(on));
  try { localStorage.setItem('sara-theme', on ? 'night' : 'day'); } catch { /* ignore */ }
};
$('setupNeighbor').onchange = saveSetup;
$('setupFamily').onchange = saveSetup;
$('shareName').onchange = saveSetup;
$('shareReason').onchange = saveSetup;
$('shareLocation').onchange = saveSetup;
$('saveSetup').onclick = saveSetup;
$('startDrill').onclick = () => {
  $('notice').textContent = t('drillStarted');
  submit(lang.startsWith('te') ? t('callAmbulance') : 'call an ambulance', 'button');
};
$('cancelDrill').onclick = () => submit(lang.startsWith('te') ? 'రద్దు' : 'cancel', 'button');
$('deleteData').onclick = deleteLocalData;
$('reset').onclick = resetDemo;

$('consentLocal').onclick = () => {
  closeConsent();
  if (!session) return;
  $('notice').textContent = t('checkingVoice');
  chooseEngine().then(ready => {
    if (!session) return;
    if (ready) listen();
    else if (!$('consent').open) { session = false; draw(); }
  });
};
$('consentBrowser').onclick = () => {
  try { localStorage.setItem('sara-stt-consent', 'browser'); } catch { /* ignore */ }
  closeConsent();
  localVoice = false;
  if (session && !speaking) listen();
};
$('consentType').onclick = () => {
  try { localStorage.setItem('sara-stt-consent', 'type'); } catch { /* ignore */ }
  closeConsent();
  stop(lang.startsWith('te') ? 'కింద టైప్ చేసి కొనసాగించండి.' : 'Type below to continue.');
};
$('consent').addEventListener('cancel', event => {
  event.preventDefault();
  closeConsent();
  session = false;
  draw();
  $('notice').textContent = t('consentFine');
});

// Restore preferences and voices.
if (localStorage.getItem('sara-text') === 'large') {
  document.documentElement.dataset.text = 'large';
  $('textSize').setAttribute('aria-pressed', 'true');
}
if (localStorage.getItem('sara-theme') === 'night') {
  document.documentElement.dataset.theme = 'night';
  $('nightMode').setAttribute('aria-pressed', 'true');
}
if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
  synth.onvoiceschanged = loadVoices;
}

// Reminder and drill timers run only while the page is open.
setInterval(() => {
  const now = new Date();
  let changed = false;
  const due = [];
  for (const reminder of state.reminders) {
    if (reminder.done || reminder.when > now.getTime()) continue;
    if (now.getTime() - reminder.when > 60000) {
      reminder.done = true;
      reminder.missed = true;
      changed = true;
      continue;
    }
    reminder.done = true;
    changed = true;
    due.push(reminder.text[lang.startsWith('te') ? 'te' : 'en']);
  }
  if (changed) { persist(); draw(); }
  if (due.length && !speaking) speak(due.join('. '));
  if (state.emergency.drill?.active && now.getTime() > state.emergency.drill.timeoutAt) {
    state.lang = lang;
    const message = expire(state, now);
    persist();
    draw();
    if (message && !speaking) speak(message);
  }
}, 1000);

if (!androidApp && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* offline support is optional */ });
}

applyStaticLang();
draw();
speechStatus().then(info => { speechInfo = info; draw(); });
