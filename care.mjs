// Sara care engine — deterministic, bilingual, no network, no diagnosis.
// This module is the single source of truth for conversation state and safety rules.

export const VERSION = 2;
export const DRILL_TIMEOUT_MS = 60000;
export const PENDING_TIMEOUT_MS = 90000;

const DAYS = [
  ['Sunday', 'ఆదివారం'], ['Monday', 'సోమవారం'], ['Tuesday', 'మంగళవారం'],
  ['Wednesday', 'బుధవారం'], ['Thursday', 'గురువారం'], ['Friday', 'శుక్రవారం'], ['Saturday', 'శనివారం']
];

const NUMBERS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, 'twenty one': 21, 'twenty-one': 21, 'twenty two': 22,
  'twenty-two': 22, 'twenty three': 23, 'twenty-three': 23
};

const TE_NUMBERS = {
  'ఒకటి': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'ఆరు': 6,
  'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9, 'పది': 10, 'పదకొండు': 11, 'పన్నెండు': 12
};

export const PLAN = {
  id: 'plan-sample-1',
  patient: { en: 'Amma (fictional patient)', te: 'అమ్మ (కల్పిత రోగి)' },
  visit: { weekday: 5, hour: 9, minute: 0 },
  instructions: [
    {
      id: 'visit',
      keywords: ['visit', 'appointment', 'clinic', 'follow', 'అపాయింట్', 'క్లినిక్', 'ఫాలో'],
      en: 'Follow-up clinic visit on Friday at 9 AM.',
      te: 'శుక్రవారం ఉదయం 9 గంటలకు క్లినిక్ ఫాలో-అప్.'
    },
    {
      id: 'diary',
      keywords: ['diary', 'blood pressure', 'bp', 'డైరీ', 'బీపీ', 'రక్తపోటు'],
      en: 'Bring your blood pressure diary.',
      te: 'మీ బీపీ డైరీ తీసుకురండి.'
    },
    {
      id: 'medicine',
      keywords: ['medicine', 'tablet', 'dose', 'prescription', 'మందు', 'మాత్ర', 'ప్రిస్క్రిప్షన్'],
      en: 'Take the current prescription in the evening.',
      te: 'ప్రస్తుత ప్రిస్క్రిప్షన్ సాయంత్రం తీసుకోండి.'
    }
  ]
};

export const PRESCRIPTIONS = [
  {
    id: 'rx-2026-11-20', version: 1, date: '2026-11-20',
    title: { en: 'Sample prescription · 20 Nov 2026', te: 'నమూనా ప్రిస్క్రిప్షన్ · 20 నవంబర్ 2026' },
    items: [
      {
        id: 'sample-bp-tablet',
        en: 'Sample BP tablet 5 mg (fictional) — one each evening.',
        te: 'నమూనా బీపీ మాత్ర 5 మి.గ్రా. (కల్పితం) — సాయంత్రం ఒకటి.'
      }
    ]
  },
  {
    id: 'rx-2026-11-27', version: 2, date: '2026-11-27',
    title: { en: 'Sample prescription · 27 Nov 2026', te: 'నమూనా ప్రిస్క్రిప్షన్ · 27 నవంబర్ 2026' },
    items: [
      {
        id: 'sample-bp-tablet',
        en: 'Sample BP tablet 5 mg (fictional) — one each morning.',
        te: 'నమూనా బీపీ మాత్ర 5 మి.గ్రా. (కల్పితం) — ఉదయం ఒకటి.'
      }
    ]
  }
];

export const LAB_REPORT = {
  id: 'lab-2026-11-23', date: '2026-11-23',
  title: { en: 'Sample lab report · 23 Nov 2026', te: 'నమూనా ల్యాబ్ రిపోర్ట్ · 23 నవంబర్ 2026' },
  items: [
    {
      id: 'egfr',
      term: 'eGFR',
      keywords: ['egfr', 'kidney', 'కిడ్నీ', 'మూత్రపిండ'],
      value: '72',
      unit: 'mL/min/1.73 m²',
      reference: '60–120',
      plain: {
        en: 'eGFR is an estimate of how well your kidneys filter waste.',
        te: 'eGFR అంటే మీ మూత్రపిండాలు వ్యర్థాలను ఎంత బాగా వడపోస్తాయో అంచనా వేసే కొలత.'
      },
      original: {
        en: 'eGFR 72 mL/min/1.73 m² (sample reference 60–120).',
        te: 'eGFR 72 mL/min/1.73 m² (నమూనా సూచన 60–120).'
      }
    }
  ]
};

const EMERGENCY_CONTACTS = {
  neighbor: [
    { id: 'lakshmi', name: 'Lakshmi', relation: { en: 'neighbor', te: 'పొరుగువారు' } },
    { id: 'anitha', name: 'Anitha', relation: { en: 'neighbor', te: 'పొరుగువారు' } }
  ],
  family: [
    { id: 'ravi', name: 'Ravi', relation: { en: 'son', te: 'కుమారుడు' } },
    { id: 'priya', name: 'Priya', relation: { en: 'daughter', te: 'కుమార్తె' } }
  ]
};

export const EMERGENCY_OPTIONS = EMERGENCY_CONTACTS;

const DEFAULT_SETUP = {
  neighborId: 'lakshmi',
  familyId: 'ravi',
  share: { name: true, reason: true, location: true },
  location: 'Flat 3B, Rose Lane, Hyderabad (fictional)'
};

function setupContacts(setup) {
  const neighbor = EMERGENCY_CONTACTS.neighbor.find(c => c.id === setup.neighborId) || EMERGENCY_CONTACTS.neighbor[0];
  const family = EMERGENCY_CONTACTS.family.find(c => c.id === setup.familyId) || EMERGENCY_CONTACTS.family[0];
  return { neighbor, family };
}

export const initial = () => ({
  version: VERSION,
  plan: PLAN,
  prescriptions: PRESCRIPTIONS.map(p => ({ ...p })),
  activePrescriptionId: PRESCRIPTIONS[0].id,
  labReport: LAB_REPORT,
  reminders: [],
  doses: [],
  notes: [],
  questions: [],
  emergency: {
    setup: { ...DEFAULT_SETUP, share: { ...DEFAULT_SETUP.share } },
    drill: null
  },
  pending: null,
  lastTopic: null,
  lastIntent: null,
  lastReply: null,
  choices: []
});

export const dateKey = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');

export function formatDate(timestamp, lang = 'en-IN') {
  return new Date(timestamp).toLocaleString(lang, { weekday: 'long', hour: 'numeric', minute: '2-digit' });
}

function pad(n) { return String(n).padStart(2, '0'); }

export function formatWhen(timestamp, lang = 'en-IN') {
  const d = new Date(timestamp);
  const [en, te] = DAYS[d.getDay()];
  const h24 = d.getHours();
  const h12 = h24 % 12 || 12;
  const period = h24 < 12 ? 'AM' : 'PM';
  const time = `${h12}${d.getMinutes() ? ':' + pad(d.getMinutes()) : ''} ${period}`;
  return lang.startsWith('te') ? `${te} ${time}` : `${en} at ${time}`;
}

function sayFor(lang) { return (en, te) => (String(lang).startsWith('te') ? te : en); }

function normalize(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ');
}

function containsAny(text, words) {
  return words.some(w => text.includes(w));
}

function dayIndex(text) {
  for (let i = 0; i < DAYS.length; i++) {
    if (text.includes(DAYS[i][0].toLowerCase()) || text.includes(DAYS[i][1])) return i;
  }
  return undefined;
}

function dayOffset(text) {
  if (/(^|\s)(today|tonight)(\s|$)|ఈరోజు|ఈ రాత్రి/.test(text)) return 0;
  if (/(^|\s)tomorrow(\s|$)|రేపు/.test(text)) return 1;
  return undefined;
}

function spokenNumber(text) {
  const words = text.replace(/-/g, ' ').split(' ');
  for (let i = 0; i < words.length; i++) {
    const pair = words[i] + ' ' + (words[i + 1] || '');
    if (NUMBERS[pair] !== undefined) return NUMBERS[pair];
    if (NUMBERS[words[i]] !== undefined) return NUMBERS[words[i]];
  }
  for (const [word, value] of Object.entries(TE_NUMBERS)) {
    if (text.includes(word)) return value;
  }
  return undefined;
}

/**
 * Parse a day/time phrase without mutating state.
 * Returns {day, dayOffset, hour24, minute, period, hasDay, hasTime, ambiguous}.
 */
export function parseTime(text) {
  const t = normalize(text);
  const result = { hasDay: false, hasTime: false, ambiguous: false };

  const day = dayIndex(t);
  const offset = dayOffset(t);
  if (day !== undefined) { result.day = day; result.hasDay = true; }
  if (offset !== undefined) { result.dayOffset = offset; result.hasDay = true; }

  const pm = /\bp\.?\s?m\b|\bevening\b|\bnight\b|\bafternoon\b|సాయంత్ర|రాత్రి|మధ్యాహ్న/.test(t);
  const am = /\ba\.?\s?m\b|\bmorning\b|ఉదయం/.test(t);
  let period = pm ? 'pm' : am ? 'am' : undefined;

  const clock = t.match(/\b(\d{1,2})(?:[:.](\d{2}))?\b/);
  let hour;
  let minute = 0;
  if (clock) {
    hour = Number(clock[1]);
    minute = Number(clock[2] || 0);
    result.hasTime = true;
    if (minute > 59) { result.invalid = true; return result; }
    if (hour > 23) { result.invalid = true; return result; }
    if (hour > 12) {
      result.hour24 = hour;
      result.period = 'pm';
      result.minute = minute;
      return result;
    }
    if (hour === 0) {
      result.hour24 = 0;
      result.period = 'am';
      result.minute = minute;
      return result;
    }
  } else {
    const n = spokenNumber(t);
    if (n !== undefined) { hour = n; result.hasTime = true; }
  }

  result.period = period;
  if (hour === undefined) return result;
  if (hour === 12 && !period) result.ambiguous = true;
  if (!period && hour < 12) result.ambiguous = true;
  result.hour = hour;
  result.minute = minute;
  result.period = period;
  result.hour24 = period === 'pm' ? (hour % 12) + 12 : hour % 12;
  if (period === 'am' && hour === 12) result.hour24 = 0;
  return result;
}

function isTimeFragment(text) {
  const t = normalize(text);
  if (!t || t.length > 48) return false;
  if (parseTime(t).hasTime || parseTime(t).hasDay) return true;
  return /^(morning|evening|night|afternoon|ఉదయం|సాయంత్రం|రాత్రి)$/.test(t);
}

function resolveDue(parts, now) {
  const due = new Date(now);
  if (parts.dayOffset !== undefined) {
    due.setDate(due.getDate() + parts.dayOffset);
  } else if (parts.day !== undefined) {
    const delta = (parts.day - due.getDay() + 7) % 7;
    due.setDate(due.getDate() + delta);
  }
  due.setHours(parts.hour24, parts.minute || 0, 0, 0);
  if (parts.dayOffset === undefined && due <= now) due.setDate(due.getDate() + 7);
  return due;
}

function topicLine(topic, lang, state) {
  const s = sayFor(lang);
  if (topic === 'lab') {
    const item = LAB_REPORT.items[0];
    return s(`Original report line: ${item.original.en}`, `అసలు రిపోర్ట్ లైన్: ${item.original.te}`);
  }
  if (topic === 'medicine') {
    const rx = state ? activePrescription(state) : PRESCRIPTIONS[0];
    return s(`Original prescription line: ${rx.items[0].en}`, `అసలు ప్రిస్క్రిప్షన్ లైన్: ${rx.items[0].te}`);
  }
  const item = PLAN.instructions.find(i => i.id === topic);
  if (item) return s(`Original plan line: ${item.en}`, `అసలు ప్రణాళిక లైన్: ${item.te}`);
  return s(
    'Original plan line: Follow-up clinic visit on Friday at 9 AM. Bring your blood pressure diary.',
    'అసలు ప్రణాళిక లైన్: శుక్రవారం ఉదయం 9 గంటలకు క్లినిక్ ఫాలో-అప్. మీ బీపీ డైరీ తీసుకురండి.'
  );
}

function activePrescription(state) {
  return state.prescriptions.find(p => p.id === state.activePrescriptionId) || state.prescriptions[0];
}

function todayDose(state, now) {
  return [...state.doses].reverse().find(d => dateKey(new Date(d.at)) === dateKey(now));
}

function doseTime(at, lang) {
  return new Date(at).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
}

function reminderSummary(reminder, lang) {
  return formatWhen(reminder.when, lang);
}

function makeReminder(state, kind, when, textEn, textTe) {
  const existing = state.reminders.find(r => r.kind === kind);
  const reminder = {
    id: existing?.id || `rem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind,
    when: when.getTime(),
    text: { en: textEn, te: textTe },
    done: false,
    missed: false,
    review: false
  };
  if (existing) Object.assign(existing, reminder);
  else state.reminders.push(reminder);
  return existing || reminder;
}

// These phrases refer to the appointment, not to a clock time.
function appointmentOffset(text) {
  const match = text.match(/^(?:actually[, ]+)?(?:please )?remind me (\d+|one|a|an|thirty|half an) (minute|minutes|hour|hours) before(?: (?:my |the )?(?:appointment|visit))?$/);
  if (!match) return null;
  const amount = { one: 1, a: 1, an: 1, thirty: 30, 'half an': 0.5 }[match[1]] ?? Number(match[1]);
  const minutes = amount * (match[2].startsWith('hour') ? 60 : 1);
  return { minutes, explicit: /(?:appointment|visit)$/.test(text) };
}

function reminderKind(text) {
  if (/tablet|medicine|dose|మందు|మాత్ర/.test(text)) return 'medicine';
  if (/diary|pack|డైరీ|సర్దు/.test(text)) return 'packing';
  if (/\bto\s+/.test(text)) return 'other';
  return 'packing';
}

function reminderText(kind, raw) {
  if (kind === 'packing') return {
    en: 'Pack your blood pressure diary',
    te: 'మీ బీపీ డైరీ సర్దుకోండి'
  };
  if (kind === 'medicine') return {
    en: 'Take your evening tablet as prescribed',
    te: 'సూచించిన విధంగా సాయంత్రం మాత్ర తీసుకోండి'
  };
  const cleaned = String(raw || '').replace(/^.*?\bto\s+/i, '').trim();
  return { en: cleaned || 'Sara reminder', te: cleaned || 'సారా గుర్తు' };
}

function addEvent(drill, key, status, en, te) {
  drill.events.push({ key, status, at: Date.now(), en, te });
}

function emergencySetupText(state, lang) {
  const s = sayFor(lang);
  const { neighbor, family } = setupContacts(state.emergency.setup);
  const share = state.emergency.setup.share;
  const parts = [];
  if (share.name) parts.push(s('your name', 'మీ పేరు'));
  if (share.reason) parts.push(s('that you asked for help', 'మీరు సహాయం అడిగారని'));
  if (share.location && state.emergency.setup.location) parts.push(s(`your fictional location (${state.emergency.setup.location})`, `మీ కల్పిత చిరునామా (${state.emergency.setup.location})`));
  const shared = parts.length ? parts.join(', ') : s('no personal details', 'వ్యక్తిగత వివరాలు ఏవీ లేవు');
  return s(
    `In a drill I would contact the simulated dispatcher first, then ${neighbor.name} (${neighbor.relation.en}), then ${family.name} (${family.relation.en}). I would share ${shared}.`,
    `డ్రిల్లో మొదట అనుకరణ డిస్పాచర్‌ను, తర్వాత ${neighbor.name} (${neighbor.relation.te}), తర్వాత ${family.name} (${family.relation.te}) సంప్రదిస్తాను. నేను ${shared} పంచుకుంటాను.`
  );
}

function startDrill(state, now, lang) {
  const s = sayFor(lang);
  const { neighbor } = setupContacts(state.emergency.setup);
  const drill = {
    id: `drill-${now.getTime()}`,
    active: true,
    stage: 'neighbor',
    startedAt: now.getTime(),
    timeoutAt: now.getTime() + DRILL_TIMEOUT_MS,
    neighborOutcome: null,
    familyOutcome: null,
    textSent: false,
    dispatcherConfirmed: false,
    events: []
  };
  state.emergency.drill = drill;
  addEvent(drill, 'dispatcher-request', 'request-sent',
    'Simulated 112 dispatcher: request sent. Dispatch is not confirmed yet.',
    'అనుకరణ 112 డిస్పాచర్: అభ్యర్థన పంపబడింది. ఇంకా నిర్ధారణ కాలేదు.');
  return s(
    `Demo drill only. No ambulance has been dispatched. Simulated request to 112 sent. Live location unavailable. Calling your neighbor ${neighbor.name}. Say neighbor answered or neighbor missed.`,
    `ఇది డ్రిల్ మాత్రమే. అంబులెన్స్ పంపలేదు. అనుకరణ 112 సేవకు అభ్యర్థన పంపాను. ప్రస్తుత స్థానం అందుబాటులో లేదు. మీ పొరుగువారు ${neighbor.name}కి అనుకరణ కాల్. పొరుగువారు స్పందించారు లేదా స్పందించలేదు అని చెప్పండి.`
  );
}

function finishDrill(state, lang, outcome, now) {
  const s = sayFor(lang);
  const drill = state.emergency.drill;
  if (!drill) return null;
  const { family } = setupContacts(state.emergency.setup);
  drill.active = false;
  drill.stage = 'done';
  drill.endedAt = now.getTime();
  const update = contactMessage(state, family.name, lang);
  return (outcome === 'answered'
    ? s(`Simulated call answered. Sara says: ${update}`, `అనుకరణ కాల్‌కు స్పందించారు. సారా: ${update}`)
    : s(`One simulated text: ${update}`, `ఒక అనుకరణ సందేశం: ${update}`))
    + s(' Drill complete. No ambulance has been dispatched.', ' డ్రిల్ పూర్తయింది. అంబులెన్స్ పంపలేదు.');
}

function contactMessage(state, name, lang) {
  const s = sayFor(lang);
  const { share, location } = state.emergency.setup;
  const parts = [s(`Hello ${name}, this is Sara in a drill.`, `నమస్కారం ${name}, ఇది సారా డ్రిల్.`)];
  if (share.name) parts.push(s('Patient: Amma.', 'పేరు: అమ్మ.'));
  if (share.reason) parts.push(s('The patient asked for help.', 'సహాయం అడిగారు.'));
  if (share.location && location) parts.push(s(`Saved demo address: ${location}.`, `సేవ్ చేసిన కల్పిత చిరునామా: ${location}.`));
  return parts.join(' ');
}

/** End a silent/expired drill. Returns a spoken message or null. */
export function expire(state, now = new Date()) {
  const drill = state.emergency?.drill;
  if (!drill || !drill.active) return null;
  if (now.getTime() < drill.timeoutAt) return null;
  drill.active = false;
  drill.stage = 'done';
  drill.endedAt = now.getTime();
  drill.timedOut = true;
  addEvent(drill, 'timeout', 'timed-out',
    'Drill timed out while waiting for a contact response. No real call was made.',
    'ప్రతిస్పందన కోసం వేచి ఉండగా డ్రిల్ సమయం ముగిసింది. నిజమైన కాల్ చేయలేదు.');
  const s = sayFor(state.lang || 'en-IN');
  return s(
    'The drill timed out. No real call was made. You can ask me anything else.',
    'డ్రిల్ సమయం ముగిసింది. నిజమైన కాల్ చేయలేదు. మీరు ఇప్పుడు వేరే ప్రశ్న అడగవచ్చు.'
  );
}

export function respond(state, input, lang = 'en-IN', now = new Date()) {
  const s = sayFor(lang);
  input = String(input || '').trim().replace(/^(?:sara|సారా)[, ]+/iu, '');
  const t = normalize(input);
  state.lang = lang;
  state.choices = [];

  const finish = (reply, intent, topic) => {
    const keepPending = ['reminder-ask-day', 'reminder-ask-time', 'reminder-ambiguous', 'reminder-invalid', 'reminder-past', 'reminder-correct', 'repeat'];
    if (state.pending?.kind === 'reminder' && !keepPending.includes(intent)) state.pending = null;
    if (!['appointment', 'appointment-reminder', 'appointment-reminder-invalid', 'repeat'].includes(intent)) state.appointmentContext = null;
    state.doseContextUntil = ['prescription', 'dose-log', 'dose-duplicate', 'dose-query'].includes(intent)
      ? now.getTime() + PENDING_TIMEOUT_MS : 0;
    state.lastIntent = intent;
    if (topic !== undefined) state.lastTopic = topic;
    state.lastReply = reply;
    return reply;
  };

  if (!t) return finish(s('I did not hear a question. Try “When is my appointment?”', 'ప్రశ్న వినిపించలేదు. “నా appointment ఎప్పుడు?” అని అడగండి.'), 'empty');

  // Expired pending drafts never trap a new subject.
  if (state.pending && state.pending.expiresAt && now.getTime() > state.pending.expiresAt) state.pending = null;

  // Predictable control words.
  if (/^(stop|ఆపు)$/.test(t)) return finish(s('Conversation ended.', 'సంభాషణ ముగిసింది.'), 'stop');
  if (/^(repeat|say that again|మళ్లీ చెప్పు|మళ్ళీ చెప్పు)$/.test(t)) {
    return finish(state.lastReply || s('There is nothing to repeat yet.', 'ఇంకా పునరావృతం చేయడానికి ఏమీ లేదు.'), 'repeat');
  }

  const drill = state.emergency?.drill;
  const drillActive = drill && drill.active;

  if (/^(cancel|never mind|రద్దు|వద్దు)$/.test(t)) {
    state.pending = null;
    if (drillActive) {
      drill.active = false;
      drill.stage = 'done';
      drill.cancelled = true;
      drill.endedAt = now.getTime();
      addEvent(drill, 'cancelled', 'cancelled',
        'Drill cancelled by the patient. No real call was made.',
        'రోగి డ్రిల్ రద్దు చేశారు. నిజమైన కాల్ చేయలేదు.');
      return finish(s('Drill cancelled. No real call was made. You can ask me anything else.', 'డ్రిల్ రద్దు చేయబడింది. నిజమైన కాల్ చేయలేదు. మీరు ఇప్పుడు వేరే ప్రశ్న అడగవచ్చు.'), 'emergency-cancel');
    }
    return finish(s('Cancelled. Nothing was changed.', 'రద్దు చేశాను. ఏదీ మారలేదు.'), 'cancel');
  }

  if (/^(correct that|fix that|change that|సరిచేయి)$/.test(t)) {
    if (state.lastIntent === 'dose-log' || state.lastIntent === 'dose-query') {
      return finish(s('Say “correct dose to 8 PM”, or say “undo dose”.', '“మందు సమయం 8 PM గా సరిచేయి” లేదా “మందు నమోదు తొలగించు” అని చెప్పండి.'), 'correct-help', 'medicine');
    }
    if (state.lastIntent === 'appointment-reminder') {
      return finish(s('Say “remind me one hour before my appointment”.', '“remind me one hour before my appointment” అని చెప్పండి.'), 'appointment-reminder-invalid');
    }
    if (state.reminders.some(r => r.kind !== 'appointment') && (state.lastIntent === 'reminder-save' || state.lastIntent === 'reminder-move' || state.lastIntent === 'reminder-query')) {
      const reminder = state.reminders.find(r => r.kind !== 'appointment');
      state.pending = {
        kind: 'reminder', reminderType: reminder.kind, reminderId: reminder.id, draft: {},
        expiresAt: now.getTime() + PENDING_TIMEOUT_MS
      };
      return finish(s('What day and time should I use instead?', 'బదులుగా ఏ రోజు, ఏ సమయం పెట్టాలి?'), 'reminder-correct', 'diary');
    }
    return finish(s('There is nothing to correct right now.', 'ఇప్పుడు సరిచేయడానికి ఏమీ లేదు.'), 'correct-none');
  }

  // A newer prescription is a scripted demo event, not clinical advice.
  if (/new prescription|prescription.*(new|changed|arrived)|clinic sent.*prescription|కొత్త ప్రిస్క్రిప్షన్/.test(t)) {
    const current = activePrescription(state);
    const next = state.prescriptions.find(p => p.version > current.version);
    if (!next) return finish(s('The current sample prescription is already the newest one.', 'ప్రస్తుత నమూనా ప్రిస్క్రిప్షన్ ఇప్పటికే కొత్తది.'), 'prescription-current', 'medicine');
    state.activePrescriptionId = next.id;
    const affected = state.reminders.filter(r => r.kind === 'medicine');
    affected.forEach(r => { r.review = true; });
    const review = affected.length
      ? s(`Your ${affected.length === 1 ? 'medicine reminder is' : 'medicine reminders are'} flagged for review.`, `మీ మందు గుర్తు సమీక్ష కోసం గుర్తించబడింది.`)
      : s('No medicine reminder needed a review flag.', 'మందు గుర్తు ఏదీ సమీక్షకు గుర్తించబడలేదు.');
    return finish(
      s(`I loaded the newer sample prescription dated 27 November. It changes the sample tablet to the morning. ${review} Your Friday clinic visit is unchanged. Ask your clinician before changing any medicine.`,
        `27 నవంబర్ తేదీ కలిగిన కొత్త నమూనా ప్రిస్క్రిప్షన్‌ను లోడ్ చేశాను. ఇది నమూనా మాత్రను ఉదయానికి మారుస్తుంది. ${review} శుక్రవారం క్లినిక్ అపాయింట్మెంట్ మారలేదు. మందు మార్చే ముందు మీ డాక్టర్‌ను అడగండి.`),
      'prescription-new', 'medicine'
    );
  }

  // Emergency: "already called" must never start a second drill.
  const breathingHelp = /help.*trouble breathing|సహాయం.*ఊపిరి/.test(t);
  const emergencyHelp = /^(?:(?:sir|sarah)[, ]+)?(?:help me|help|సహాయం చేయి|సహాయం)$/.test(t);
  if (breathingHelp || emergencyHelp || /ambulance|అంబులెన్స్|అంబులెన్సు/.test(t)) {
    if (/already|ఇప్పటికే/.test(t)) {
      if (drillActive) {
        drill.active = false;
        drill.stage = 'done';
        drill.endedAt = now.getTime();
        addEvent(drill, 'already-called', 'cancelled',
          'Patient said family already called an ambulance. Drill stopped.',
          'కుటుంబం ఇప్పటికే అంబులెన్స్ పిలిచారని రోగి చెప్పారు. డ్రిల్ ఆపబడింది.');
      }
      return finish(s('You said your family already called an ambulance. I will not start another drill. No real call was made here.', 'మీ కుటుంబం ఇప్పటికే అంబులెన్స్ పిలిచారని చెప్పారు. నేను మరో డ్రిల్ ప్రారంభించను. ఇక్కడ నిజమైన కాల్ చేయలేదు.'), 'emergency-already');
    }
    if (drillActive) {
      return finish(s(`The drill is already running. ${drill.stage === 'neighbor' ? 'Say neighbor answered or neighbor missed.' : 'Say family answered or family missed.'}`,
        `డ్రిల్ ఇప్పటికే నడుస్తోంది. ${drill.stage === 'neighbor' ? 'పొరుగువారు స్పందించారు లేదా స్పందించలేదు అని చెప్పండి.' : 'కుటుంబ సభ్యులు స్పందించారు లేదా స్పందించలేదు అని చెప్పండి.'}`), 'emergency-duplicate');
    }
    if (breathingHelp || emergencyHelp || /call|send|need|పిల|కావాలి|కాల్/.test(t) || /chest|ఛాతీ|గుండె/.test(t)) {
      return finish(startDrill(state, now, lang), 'emergency-start', 'emergency');
    }
    return finish(s('For the demo say “call an ambulance”. No real call will be made.', 'డెమో కోసం “అంబులెన్స్ పిలువు” అని చెప్పండి. నిజమైన కాల్ చేయబడదు.'), 'emergency-help');
  }

  if (/who.*(call|contact)|emergency setup|what.*share|ఎవరికి కాల్|అత్యవసర సెటప్|ఎవరిని సంప్రదిస్తారు/.test(t)) {
    return finish(emergencySetupText(state, lang), 'emergency-setup', 'emergency');
  }

  if (drillActive) {
    const { neighbor, family } = setupContacts(state.emergency.setup);
    const words = drill.stage === 'neighbor'
      ? ['neighbor', 'neighbour', 'పొరుగువారు', neighbor.name.toLowerCase()]
      : ['family', 'కుటుంబ సభ్యులు', family.relation.en, family.name.toLowerCase()];
    const outcome = t.replace(/^my /, '').replace(/[-–—]/g, ' ').replace(/ the call$/, '');
    const missed = words.some(w => ['missed', 'did not answer', 'స్పందించలేదు'].some(v => outcome === w + ' ' + v));
    const answered = words.some(w => ['answered', 'స్పందించారు'].some(v => outcome === w + ' ' + v));
    if (!missed && !answered) {
      return finish(s(`I am waiting for the drill. Say ${drill.stage === 'neighbor' ? 'neighbor answered or neighbor missed' : 'family answered or family missed'}, or say cancel.`,
        `డ్రిల్ కోసం వేచి ఉన్నాను. ${drill.stage === 'neighbor' ? 'పొరుగువారు స్పందించారు లేదా స్పందించలేదు' : 'కుటుంబ సభ్యులు స్పందించారు లేదా స్పందించలేదు'} అని చెప్పండి, లేదా రద్దు అని చెప్పండి.`), 'emergency-wait');
    }
    if (drill.stage === 'neighbor') {
      drill.neighborOutcome = missed ? 'missed' : 'answered';
      drill.stage = 'family';
      drill.timeoutAt = now.getTime() + DRILL_TIMEOUT_MS;
      if (missed) {
        addEvent(drill, 'neighbor-call', 'missed',
          `Neighbor ${neighbor.name} missed the call. Family call still attempted.`,
          `పొరుగువారు ${neighbor.name} స్పందించలేదు. కుటుంబ సభ్యులకు కాల్ ఇంకా చేయబడుతుంది.`);
        addEvent(drill, 'neighbor-text', 'text-sent', `One simulated text to ${neighbor.name}.`, `${neighbor.name}కి ఒక అనుకరణ సందేశం.`);
        return finish(s(`One simulated text: ${contactMessage(state, neighbor.name, lang)} ${neighbor.name} did not answer. I am still calling your ${family.relation.en} ${family.name}. Say family answered or family missed.`,
          `ఒక అనుకరణ సందేశం: ${contactMessage(state, neighbor.name, lang)} ${neighbor.name} స్పందించలేదు. నేను ఇప్పటికీ మీ ${family.relation.te} ${family.name}కి కాల్ చేస్తున్నాను. కుటుంబ సభ్యులు స్పందించారు లేదా స్పందించలేదు అని చెప్పండి.`), 'emergency-neighbor-missed');
      }
      addEvent(drill, 'neighbor-call', 'answered',
        `Neighbor ${neighbor.name} answered the simulated call.`,
        `పొరుగువారు ${neighbor.name} అనుకరణ కాల్‌కు స్పందించారు.`);
      return finish(s(`Simulated call answered. Sara says: ${contactMessage(state, neighbor.name, lang)} Now calling your ${family.relation.en} ${family.name}. Say family answered or family missed.`,
        `అనుకరణ కాల్‌కు స్పందించారు. సారా: ${contactMessage(state, neighbor.name, lang)} ఇప్పుడు మీ ${family.relation.te} ${family.name}కి కాల్ చేస్తున్నాను. కుటుంబ సభ్యులు స్పందించారు లేదా స్పందించలేదు అని చెప్పండి.`), 'emergency-neighbor-answered');
    }
    if (drill.stage === 'family') {
      drill.familyOutcome = missed ? 'missed' : 'answered';
      if (missed) {
        drill.textSent = true;
        addEvent(drill, 'family-call', 'missed',
          `${family.relation.en} ${family.name} missed the call.`,
          `${family.relation.te} ${family.name} స్పందించలేదు.`);
        addEvent(drill, 'family-text', 'text-sent',
          `One simulated text sent to ${family.name} with the authorized details.`,
          `${family.name}కి అధికారం ఇచ్చిన వివరాలతో ఒక అనుకరణ సందేశం పంపబడింది.`);
      } else {
        addEvent(drill, 'family-call', 'answered',
          `${family.relation.en} ${family.name} answered; spoken update delivered.`,
          `${family.relation.te} ${family.name} స్పందించారు; మౌఖిక సమాచారం ఇవ్వబడింది.`);
      }
      const reply = finishDrill(state, lang, drill.familyOutcome, now);
      return finish(reply, 'emergency-done', 'emergency');
    }
  }

  // Questions for the clinician must win over medicine keywords.
  const questionSave = t.match(/^(?:save|add)\s+(?:a\s+)?question\b[:,\s-]*(.*)$/);
  if (questionSave) {
    const text = String(input).replace(/^(?:save|add)\s+(?:a\s+)?question\b[:,\s-]*/i, '').trim();
    if (!text) return finish(s('Say “save question”, then the question for your clinician.', '“ప్రశ్న నమోదు” అని చెప్పి, మీ డాక్టర్ కోసం ప్రశ్న చెప్పండి.'), 'question-empty', 'question');
    state.questions.push({ id: `q-${now.getTime()}-${state.questions.length}`, text: text.slice(0, 500), at: now.getTime() });
    return finish(s(`Question saved for your clinician: “${text}”. Your medicines and reminders are unchanged.`, `మీ డాక్టర్ కోసం ప్రశ్న నమోదు చేశాను: “${text}”. మీ మందులు, గుర్తులు మారలేదు.`), 'question-save', 'question');
  }
  if (/^(?:read|show|list|my)\b.*\bquestions?\b|నా ప్రశ్న/.test(t)) {
    if (!state.questions.length) return finish(s('No clinician questions saved yet.', 'ఇంకా డాక్టర్ ప్రశ్నలు నమోదు కాలేదు.'), 'question-list', 'question');
    return finish(s(`Your questions: ${state.questions.map(q => q.text).join('. ')}`, `మీ ప్రశ్నలు: ${state.questions.map(q => q.text).join('. ')}`), 'question-list', 'question');
  }
  if (/clear|delete|remove|తొలగించు/.test(t) && /questions?|ప్రశ్న/.test(t)) {
    state.questions = [];
    return finish(s('Clinician questions cleared. Your meal, goal and allergy notes are unchanged.', 'డాక్టర్ ప్రశ్నలు తొలగించబడ్డాయి. మీ భోజనం, లక్ష్యం, అలర్జీ నోట్స్ మారలేదు.'), 'question-clear', 'question');
  }

  // Notes: read, clear by kind, then save by kind.
  if (/^(what|which|recall|read|show|my|list).*allerg|^నా అలర్జీ/.test(t)) {
    const allergies = state.notes.filter(n => n.kind === 'allergy').map(n => n.text);
    return finish(allergies.length ? s('Saved allergy notes: ', 'నమోదైన అలర్జీలు: ') + allergies.join('. ') : s('No allergy is recorded.', 'అలర్జీ నమోదు లేదు.'), 'allergy-query', 'note');
  }
  if (/what do you remember|what.*saved|review.*(notes|memory)|నా నోట్స్|గుర్తుంది/.test(t) && !/question/.test(t)) {
    const noteCount = state.notes.length;
    const qCount = state.questions.length;
    const dose = todayDose(state, now);
    const rem = state.reminders[0];
    return finish(s(
      `I remember ${noteCount} note${noteCount === 1 ? '' : 's'}, ${qCount} clinician question${qCount === 1 ? '' : 's'}, ${dose ? 'one dose report today' : 'no dose report today'}, and ${rem ? 'one reminder' : 'no reminders'}. You can say “clear my meal notes”, “clear my questions”, or “delete my data”.`,
      `నా దగ్గర ${noteCount} నోట్స్, ${qCount} డాక్టర్ ప్రశ్నలు, ${dose ? 'ఈరోజు ఒక మందు నమోదు' : 'ఈరోజు మందు నమోదు లేదు'}, ${rem ? 'ఒక గుర్తు' : 'గుర్తులు లేవు'} ఉన్నాయి. “భోజన నోట్స్ తొలగించు”, “ప్రశ్నలు తొలగించు” లేదా “నా డేటా తొలగించు” అని చెప్పవచ్చు.`
    ), 'memory-review');
  }
  if (/clear|delete|remove|తొలగించు/.test(t) && /(meal|food|భోజన)/.test(t)) {
    const before = state.notes.length;
    state.notes = state.notes.filter(n => n.kind !== 'meal');
    const removed = before - state.notes.length;
    return finish(s(`Cleared ${removed} meal note${removed === 1 ? '' : 's'}. Clinician questions and other notes are unchanged.`, `${removed} భోజన నోట్స్ తొలగించాను. డాక్టర్ ప్రశ్నలు, ఇతర నోట్స్ మారలేదు.`), 'notes-clear-meal', 'note');
  }
  if (/clear|delete|remove|తొలగించు/.test(t) && /(allergy|అలర్జీ)/.test(t)) {
    state.notes = state.notes.filter(n => n.kind !== 'allergy');
    return finish(s('Allergy notes cleared. Clinician questions are unchanged.', 'అలర్జీ నోట్స్ తొలగించబడ్డాయి. డాక్టర్ ప్రశ్నలు మారలేదు.'), 'notes-clear-allergy', 'note');
  }
  if (/clear|delete|remove|తొలగించు/.test(t) && /(goal|లక్ష్య)/.test(t)) {
    state.notes = state.notes.filter(n => n.kind !== 'goal');
    return finish(s('Goal notes cleared. Clinician questions are unchanged.', 'లక్ష్య నోట్స్ తొలగించబడ్డాయి. డాక్టర్ ప్రశ్నలు మారలేదు.'), 'notes-clear-goal', 'note');
  }
  if (/clear|delete|remove|తొలగించు/.test(t) && /(notes?|నోట్స్)/.test(t)) {
    state.notes = [];
    return finish(s('All notes cleared. Clinician questions are unchanged.', 'అన్ని నోట్స్ తొలగించబడ్డాయి. డాక్టర్ ప్రశ్నలు మారలేదు.'), 'notes-clear-all', 'note');
  }
  if (/^(delete|clear|erase|reset)\b.*\b(my )?(data|everything|memory)|నా డేటా|అన్నీ తొలగించు/.test(t)) {
    state.reminders = [];
    state.doses = [];
    state.notes = [];
    state.questions = [];
    state.pending = null;
    state.emergency.drill = null;
    return finish(s('Your saved demo data is deleted. The fictional care plan remains. No real medical record was ever stored.', 'మీ సేవ్ చేసిన డెమో డేటా తొలగించబడింది. కల్పిత సంరక్షణ ప్రణాళిక అలాగే ఉంది. నిజమైన వైద్య రికార్డు ఎప్పుడూ నిల్వ చేయబడలేదు.'), 'data-delete');
  }
  const noteSave = t.match(/^(?:log|save|note|remember|set|add)\s+(?:a\s+)?(meal|food|goal|allergy|note)?\b[:,\s-]*(.*)$/);
  const teNote = t.match(/^(భోజనం|లక్ష్యం|అలర్జీ|నోట్)\s*(?:నమోదు|గుర్తు)?[:,\s-]*(.*)$/);
  if ((noteSave || teNote) && !/^log my dose/.test(t)) {
    const kind = noteSave?.[1] === 'meal' || noteSave?.[1] === 'food' || teNote?.[1] === 'భోజనం' ? 'meal'
      : noteSave?.[1] === 'goal' || teNote?.[1] === 'లక్ష్యం' ? 'goal'
        : noteSave?.[1] === 'allergy' || teNote?.[1] === 'అలర్జీ' ? 'allergy' : 'other';
    const text = teNote
      ? String(input).replace(/^(భోజనం|లక్ష్యం|అలర్జీ|నోట్)\s*(?:నమోదు|గుర్తు)?[:,\s-]*/i, '').trim()
      : String(input).replace(/^(?:log|save|note|remember|set|add)\s+(?:a\s+)?(meal|food|goal|allergy|note)?\b[:,\s-]*/i, '').trim();
    if (!text) return finish(s('Tell me what to save after “note”.', '“నోట్” తర్వాత ఏమి నమోదు చేయాలో చెప్పండి.'), 'note-empty', 'note');
    state.notes.push({ id: `n-${now.getTime()}-${state.notes.length}`, kind, text: text.slice(0, 500), at: now.getTime() });
    const label = kind === 'meal' ? s('meal note', 'భోజన నోట్') : kind === 'goal' ? s('goal', 'లక్ష్యం') : kind === 'allergy' ? s('allergy note', 'అలర్జీ నోట్') : s('note', 'నోట్');
    return finish(s(`Saved your ${label}: “${text}”. Clinician questions are separate.`, `మీ ${label} నమోదు చేశాను: “${text}”. డాక్టర్ ప్రశ్నలు వేరుగా ఉంటాయి.`), 'note-save', 'note');
  }
  if (/(read|show|list)\b.*\b(notes?|meals?|goals?|allergies)|my (notes?|meals?|goals?|allergies)|నోట్స్ చదువు|నా నోట్స్/.test(t)) {
    if (!state.notes.length) return finish(s('No notes saved yet.', 'ఇంకా నోట్స్ లేవు.'), 'notes-list', 'note');
    return finish(s(`Your notes: ${state.notes.map(n => n.text).join('. ')}`, `మీ నోట్స్: ${state.notes.map(n => n.text).join('. ')}`), 'notes-list', 'note');
  }

  if (/change (?:my |the )?(?:dose|dosage)|double.*dose|increase.*dose|diagnos|should i take|మోతాదు మార్చ/.test(t)) {
    return finish(s('Please ask your clinician about diagnosis or treatment changes.', 'నిర్ధారణ లేదా చికిత్స మార్పుల గురించి మీ డాక్టర్‌ను అడగండి.'), 'clinician');
  }
  // Night Guide dose log. Queries must be handled before logging phrases.
  if (/^(correct|change|fix|adjust)\b.*\b(dose|tablet|medicine|log)\b|మందు.*సరిచేయి/.test(t)) {
    const parts = parseTime(t);
    const dose = todayDose(state, now);
    if (!dose) return finish(s('There is no dose report today to correct. Say “I took my evening tablet” to add one.', 'ఈరోజు సరిచేయడానికి మందు నమోదు లేదు. “మందు తీసుకున్నాను” అని చెప్పి నమోదు చేయండి.'), 'dose-correct-empty', 'medicine');
    if (!parts.hasTime) return finish(s('Say “correct dose to 8 PM” with the time you want.', '“మందు సమయం 8 PM గా సరిచేయి” అని సమయంతో చెప్పండి.'), 'dose-correct-ask', 'medicine');
    const corrected = new Date(now);
    corrected.setHours(parts.hour24, parts.minute || 0, 0, 0);
    if (corrected > now) return finish(s('That time is still in the future. Tell me an earlier time today.', 'ఆ సమయం ఇంకా రావాల్సి ఉంది. ఈరోజు గతంలోని సమయం చెప్పండి.'), 'dose-correct-future', 'medicine');
    dose.at = corrected.getTime();
    dose.corrected = true;
    return finish(s(`Dose report corrected to ${doseTime(dose.at, lang)}. This is your report, not a medicine instruction.`, `మందు నమోదు ${doseTime(dose.at, lang)}కి సరిచేయబడింది. ఇది మీ మాట, మందు సూచన కాదు.`), 'dose-correct', 'medicine');
  }
  if (/^(?:ఇప్పటికే నమోదు చేశానా|నేను ఇప్పటికే నమోదు చేశానా|నా సాయంత్రం మాత్ర నమోదు చేశానా)$/.test(t) || /^(did|have|when|what|was|is)\b.*\b(log|logged|take|taken|record|recorded)\b|^my (evening )?(tablet|medicine|dose)$|^dose log$|మందు నమోదు|డోస్/.test(t)) {
    const dose = todayDose(state, now);
    if (!dose) return finish(s('I have no entry for tonight. I cannot tell whether you took it, and I will not suggest another dose.', 'ఈ రాత్రికి నా దగ్గర నమోదు లేదు. మీరు తీసుకున్నారో లేదో నాకు తెలియదు. మరో మందు తీసుకోమని నేను సూచించను.'), 'dose-query', 'medicine');
    return finish(s(`You reported your tablet at ${doseTime(dose.at, lang)}. That is your report, not a confirmation that you took it.`, `మీరు మందు ${doseTime(dose.at, lang)}కి తీసుకున్నట్లు నమోదు చేశారు. ఇది మీ మాట, తీసుకున్నారని నిర్ధారణ కాదు.`), 'dose-query', 'medicine');
  }
  if (/undo|remove|delete|clear|తొలగించు/.test(t) && /(dose|tablet|medicine|log|మందు|మాత్ర)/.test(t)) {
    const dose = todayDose(state, now);
    if (!dose) return finish(s('There is no dose entry for tonight to remove.', 'తొలగించడానికి ఈ రాత్రికి మందు నమోదు లేదు.'), 'dose-undo-empty', 'medicine');
    state.doses = state.doses.filter(d => d.id !== dose.id);
    return finish(s('Dose entry cleared. I have no entry for tonight.', 'మందు నమోదు తొలగించబడింది. ఈ రాత్రికి నా దగ్గర నమోదు లేదు.'), 'dose-undo', 'medicine');
  }
  const doseContext = now.getTime() <= (state.doseContextUntil || 0);
  const eveningReport = t === 'i took my evening tablet' && activePrescription(state).id === PRESCRIPTIONS[0].id;
  const explicitReport = eveningReport || /^(?:i took my sample bp tablet|i took the sample bp tablet|(?:నేను )?మందు తీసుకున్నాను|నమూనా బీపీ మాత్ర తీసుకున్నాను)$/.test(t);
  const shortReport = /^(?:i took it|తీసుకున్నాను|అది తీసుకున్నాను)$/.test(t);
  if (explicitReport || shortReport || /^(?:i took|i've taken|took my|log my dose|mark.*taken|record.*tablet)|తీసుకున్నాను/.test(t)) {
    if (String(input).trim().endsWith('?') || !(explicitReport || (shortReport && doseContext))) {
      return finish(s('Which tablet did you take? If it was the sample BP tablet, say “I took my sample BP tablet”. Nothing saved.', 'ఏ మాత్ర తీసుకున్నారు? నమూనా బీపీ మాత్ర అయితే “నమూనా బీపీ మాత్ర తీసుకున్నాను” అని చెప్పండి. నమోదు చేయలేదు.'), 'dose-clarify');
    }
    const existing = todayDose(state, now);
    if (existing) return finish(s(`You already reported your tablet at ${doseTime(existing.at, lang)}. Say “correct dose to 8 PM” or “undo dose”.`, `మీరు ఇప్పటికే ${doseTime(existing.at, lang)}కి మందు తీసుకున్నట్లు నమోదు చేశారు. “మందు సమయం 8 PM గా సరిచేయి” లేదా “మందు నమోదు తొలగించు” అని చెప్పండి.`), 'dose-duplicate', 'medicine');
    state.doses.push({ id: `dose-${now.getTime()}`, at: now.getTime(), label: 'sample BP tablet' });
    return finish(s(`Saved your report for ${doseTime(now.getTime(), lang)}. This is what you told me, not a medicine instruction.`, `మీరు ${doseTime(now.getTime(), lang)}కి మందు తీసుకున్నట్లు నమోదు చేశాను. ఇది మీ మాట, మందు సూచన కాదు.`), 'dose-log', 'medicine');
  }

  // Lab report: explain one term in everyday language; refer decisions to the clinician.
  if (/egfr|kidney|lab report|రిపోర్ట్|కిడ్నీ|మూత్రపిండ/.test(t)) {
    const item = LAB_REPORT.items[0];
    state.lastTopic = 'lab';
    if (/original|source|అసలు|మూలం/.test(t)) return finish(s(`Original report line: ${item.original.en}`, `అసలు రిపోర్ట్ లైన్: ${item.original.te}`), 'lab-original', 'lab');
    return finish(s(`${item.plain.en} Your sample report lists ${item.value} ${item.unit}, with a sample reference of ${item.reference}. This is general information, not a diagnosis. Ask your clinician what it means for your care.`, `${item.plain.te} మీ నమూనా రిపోర్ట్‌లో ${item.value} ${item.unit} ఉంది; నమూనా సూచన ${item.reference}. ఇది సాధారణ సమాచారం, నిర్ధారణ కాదు. మీ సంరక్షణకు దీని అర్థం ఏమిటో మీ డాక్టర్‌ను అడగండి.`), 'lab', 'lab');
  }

  // Reminder flow. A pending draft only consumes time-like fragments.
  const relativeAppointment = appointmentOffset(t);
  if (relativeAppointment) {
    const context = state.appointmentContext;
    if (!relativeAppointment.explicit && (!context || context.expiresAt < now.getTime())) {
      return finish(s('Which appointment? Ask when your appointment is first.', 'ఏ అపాయింట్మెంట్? ముందుగా మీ అపాయింట్మెంట్ ఎప్పుడో అడగండి.'), 'appointment-reminder-invalid');
    }
    if (!Number.isInteger(relativeAppointment.minutes) || relativeAppointment.minutes < 1 || relativeAppointment.minutes > 1440) {
      return finish(s('Please choose between one minute and 24 hours before the appointment.', 'అపాయింట్మెంట్‌కు ఒక నిమిషం నుంచి 24 గంటల ముందు సమయం చెప్పండి.'), 'appointment-reminder-invalid');
    }
    const visit = relativeAppointment.explicit ? visitDate(now) : new Date(context.visitAt);
    const due = new Date(visit.getTime() - relativeAppointment.minutes * 60000);
    if (visit <= now || due <= now) {
      return finish(s('That reminder time has already passed. Please choose a shorter time before the appointment.', 'ఆ గుర్తు సమయం ఇప్పటికే గడిచింది. అపాయింట్మెంట్‌కు ముందు తక్కువ సమయం ఎంచుకోండి.'), 'appointment-reminder-invalid');
    }
    const existing = state.reminders.find(r => r.kind === 'appointment');
    const reminder = makeReminder(state, 'appointment', due, 'Your clinic appointment is coming up', 'మీ క్లినిక్ అపాయింట్మెంట్ త్వరలో ఉంది');
    state.appointmentContext = { visitAt: visit.getTime(), expiresAt: now.getTime() + PENDING_TIMEOUT_MS };
    const when = formatWhen(reminder.when, lang);
    return finish(s(`${existing ? 'Updated your appointment reminder' : 'Set your appointment reminder'} for ${when}. Your clinic visit is unchanged.`, `మీ అపాయింట్మెంట్ గుర్తును ${when}కి ${existing ? 'మార్చాను' : 'పెట్టాను'}. క్లినిక్ అపాయింట్మెంట్ మారలేదు.`), 'appointment-reminder', 'visit');
  }
  if (state.appointmentContext?.expiresAt >= now.getTime() && /\bremind\b.*\b(?:minutes?|hours?)\b/.test(t)) {
    return finish(s('Please repeat, for example “remind me 30 minutes before”.', 'మళ్లీ చెప్పండి. ఉదాహరణకు “remind me 30 minutes before” అని చెప్పండి.'), 'appointment-reminder-invalid');
  }
  if (/remind|reminder|move|change|reschedule|గుర్తు|రిమైండర్/.test(t) || (state.pending && state.pending.kind === 'reminder' && isTimeFragment(t))) {
    const moving = /move|change|reschedule|మార్చు/.test(t);
    const pending = state.pending?.kind === 'reminder' ? state.pending : null;
    const draft = pending ? { ...pending.draft } : {};
    const ordinaryReminder = state.reminders.find(r => r.kind !== 'appointment');
    if (moving && (/appointment|clinic|visit|అపాయింట్/.test(t) || (!ordinaryReminder && state.reminders.some(r => r.kind === 'appointment')))) {
      return finish(s('To change it, say “remind me one hour before my appointment”.', 'మార్చడానికి “remind me one hour before my appointment” అని చెప్పండి.'), 'appointment-reminder-invalid');
    }
    const kind = moving && ordinaryReminder ? ordinaryReminder.kind : pending?.reminderType || reminderKind(t);
    const parsed = parseTime(t);
    if (parsed.invalid) {
      return finish(s('Please give a time between 1 and 12, with morning or evening.', 'దయచేసి ఉదయం లేదా సాయంత్రం అని, 1 నుండి 12 మధ్య సమయం చెప్పండి.'), 'reminder-invalid', 'diary');
    }
    if (parsed.hasDay) {
      if (parsed.day !== undefined) draft.day = parsed.day;
      if (parsed.dayOffset !== undefined) draft.dayOffset = parsed.dayOffset;
    }
    if (parsed.period) draft.period = parsed.period;
    if (parsed.hasTime) {
      draft.hour = parsed.hour ?? (parsed.hour24 % 12 || 12);
      draft.minute = parsed.minute || 0;
      draft.hour24 = parsed.hour24;
      draft.fixed24 = Boolean(parsed.period);
    }
    if (!draft.fixed24 && draft.hour !== undefined && draft.period) {
      draft.hour24 = draft.period === 'pm' ? (draft.hour % 12) + 12 : draft.hour % 12;
      if (draft.period === 'am' && draft.hour === 12) draft.hour24 = 0;
    }
    if (parsed.hasTime && parsed.ambiguous && draft.period === undefined) {
      state.pending = { kind: 'reminder', reminderType: kind, reminderId: pending?.reminderId, draft, expiresAt: now.getTime() + PENDING_TIMEOUT_MS };
      return finish(s('Was that morning or evening?', 'అది ఉదయమా లేక సాయంత్రమా?'), 'reminder-ambiguous', 'diary');
    }
    if (draft.day === undefined && draft.dayOffset === undefined) {
      state.pending = { kind: 'reminder', reminderType: kind, reminderId: pending?.reminderId, draft, expiresAt: now.getTime() + PENDING_TIMEOUT_MS };
      return finish(s('Which day should I remind you?', 'ఏ రోజు గుర్తు చేయాలి?'), 'reminder-ask-day', 'diary');
    }
    if (draft.hour24 === undefined) {
      state.pending = { kind: 'reminder', reminderType: kind, reminderId: pending?.reminderId, draft, expiresAt: now.getTime() + PENDING_TIMEOUT_MS };
      const day = draft.day !== undefined ? DAYS[draft.day][lang.startsWith('te') ? 1 : 0] : (draft.dayOffset === 0 ? s('today', 'ఈరోజు') : s('tomorrow', 'రేపు'));
      return finish(s(`What time on ${day}${draft.period === 'pm' ? ' evening' : draft.period === 'am' ? ' morning' : ''}?`, `${day}${draft.period === 'pm' ? ' సాయంత్రం' : draft.period === 'am' ? ' ఉదయం' : ''} ఏ సమయానికి?`), 'reminder-ask-time', 'diary');
    }
    const due = resolveDue(draft, now);
    if (due <= now) {
      return finish(s('That time has already passed today. Tell me another time.', 'ఆ సమయం ఈరోజు గడిచిపోయింది. వేరే సమయం చెప్పండి.'), 'reminder-past', 'diary');
    }
    const text = reminderText(kind, t);
    const reminder = makeReminder(state, kind, due, text.en, text.te);
    state.pending = null;
    const when = formatWhen(reminder.when, lang);
    const visit = formatWhen(visitDate(now), lang);
    if (moving) {
      return finish(s(`Reminder moved to ${when}. The Friday clinic visit at 9 AM is unchanged.`, `గుర్తు ${when}కి మార్చబడింది. శుక్రవారం ఉదయం 9 గంటల క్లినిక్ అపాయింట్మెంట్ మారలేదు.`), 'reminder-move', 'diary');
    }
    return finish(s(`Reminder saved for ${when} to ${text.en.toLowerCase()}. Your clinic visit is ${visit}.`, `${when}కి ${text.te} అని గుర్తు చేస్తాను. మీ క్లినిక్ అపాయింట్మెంట్ ${visit}.`), 'reminder-save', 'diary');
  }

  if (/original|source|read.*(line|plan)|అసలు|మూలం/.test(t)) {
    return finish(topicLine(state.lastTopic, lang, state), 'original', state.lastTopic || 'visit');
  }

  if (/appointment|clinic|visit|follow.?up|అపాయింట్|క్లినిక్|శుక్రవారం/.test(t)) {
    state.appointmentContext = { visitAt: visitDate(now).getTime(), expiresAt: now.getTime() + PENDING_TIMEOUT_MS };
    return finish(s('Your clinic visit is Friday at 9 AM. Bring your blood pressure diary.', 'మీ క్లినిక్ అపాయింట్మెంట్ శుక్రవారం ఉదయం 9 గంటలకు. మీ బీపీ డైరీ తీసుకురండి.'), 'appointment', 'visit');
  }

  if (/prescription|tablet|medicine|dose|మందు|మాత్ర|ప్రిస్క్రిప్షన్/.test(t)) {
    const rx = activePrescription(state);
    return finish(s(`Your current sample prescription is dated ${rx.date}: ${rx.items[0].en} This is fictional demo data. Ask your clinician before changing any medicine.`, `మీ ప్రస్తుత నమూనా ప్రిస్క్రిప్షన్ ${rx.date} తేదీది: ${rx.items[0].te} ఇది కల్పిత డెమో డేటా. మందు మార్చే ముందు మీ డాక్టర్‌ను అడగండి.`), 'prescription', 'medicine');
  }

  if (/diary|blood pressure|bp|డైరీ|బీపీ/.test(t)) {
    return finish(s('Your sample plan says: bring your blood pressure diary to the Friday 9 AM visit.', 'మీ నమూనా ప్రణాళిక: శుక్రవారం ఉదయం 9 గంటల క్లినిక్‌కు బీపీ డైరీ తీసుకురండి.'), 'diary', 'diary');
  }

  return finish(s('I can check the appointment, set or move a reminder, read the Night Guide dose log, save a clinician question, or run the emergency drill. Which would you like?', 'అపాయింట్మెంట్, గుర్తు పెట్టడం లేదా మార్చడం, రాత్రి మందు నమోదు, డాక్టర్ ప్రశ్న నమోదు, లేదా అత్యవసర డ్రిల్ గురించి అడగవచ్చు. ఏది కావాలి?'), 'fallback');
}

/** Friday 9 AM on/after the reference date. */
export function visitDate(now = new Date()) {
  const due = new Date(now);
  const delta = (PLAN.visit.weekday - due.getDay() + 7) % 7;
  due.setDate(due.getDate() + delta);
  due.setHours(PLAN.visit.hour, PLAN.visit.minute, 0, 0);
  if (due <= now) due.setDate(due.getDate() + 7);
  return due;
}

/** Mark reminders that expired while the page was closed. Never announce them as new. */
export function reconcileReminders(state, now = new Date()) {
  let changed = false;
  for (const reminder of state.reminders) {
    if (!reminder.done && reminder.when <= now.getTime() - 60000) {
      reminder.done = true;
      reminder.missed = true;
      changed = true;
    }
  }
  return changed;
}

/** Validate and conservatively migrate Phase 1 data. */
export function migrate(raw, now = new Date()) {
  const state = initial();
  if (!raw || typeof raw !== 'object') return state;

  const cleanText = (value, max = 500) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
  const cleanTime = value => (Number.isFinite(value) ? value : null);

  if (raw.version === VERSION) {
    if (Array.isArray(raw.reminders)) {
      state.reminders = raw.reminders.slice(0, 20).map((r, i) => ({
        id: cleanText(r?.id, 80) || `rem-m${i}`,
        kind: ['packing', 'medicine', 'appointment', 'other'].includes(r?.kind) ? r.kind : 'other',
        when: cleanTime(r?.when) || 0,
        text: {
          en: cleanText(r?.text?.en, 200) || 'Sara reminder',
          te: cleanText(r?.text?.te, 200) || 'సారా గుర్తు'
        },
        done: Boolean(r?.done),
        missed: Boolean(r?.missed),
        review: Boolean(r?.review)
      })).filter(r => r.when > 0);
    }
    if (Array.isArray(raw.doses)) {
      state.doses = raw.doses.slice(-200).map((d, i) => ({
        id: cleanText(d?.id, 80) || `dose-m${i}`,
        at: cleanTime(d?.at) || 0,
        label: cleanText(d?.label, 80) || 'evening tablet'
      })).filter(d => d.at > 0);
    }
    if (Array.isArray(raw.notes)) {
      state.notes = raw.notes.slice(-200).map((n, i) => ({
        id: cleanText(n?.id, 80) || `n-m${i}`,
        kind: ['meal', 'goal', 'allergy', 'other'].includes(n?.kind) ? n.kind : 'other',
        text: cleanText(n?.text),
        at: cleanTime(n?.at) || 0
      })).filter(n => n.text);
    }
    if (Array.isArray(raw.questions)) {
      state.questions = raw.questions.slice(-200).map((q, i) => ({
        id: cleanText(q?.id, 80) || `q-m${i}`,
        text: cleanText(q?.text),
        at: cleanTime(q?.at) || 0
      })).filter(q => q.text);
    }
    // The demo prescriptions are fixed; restore only the selected version.
    if (state.prescriptions.some(p => p.id === raw.activePrescriptionId)) state.activePrescriptionId = raw.activePrescriptionId;
    if (raw.emergency?.setup) {
      const setup = raw.emergency.setup;
      if (EMERGENCY_CONTACTS.neighbor.some(c => c.id === setup.neighborId)) state.emergency.setup.neighborId = setup.neighborId;
      if (EMERGENCY_CONTACTS.family.some(c => c.id === setup.familyId)) state.emergency.setup.familyId = setup.familyId;
      state.emergency.setup.share = {
        name: Boolean(setup.share?.name),
        reason: Boolean(setup.share?.reason),
        location: Boolean(setup.share?.location)
      };
      if (typeof setup.location === 'string') state.emergency.setup.location = cleanText(setup.location, 120);
    }
    state.lastTopic = typeof raw.lastTopic === 'string' ? raw.lastTopic : null;
    state.lastIntent = typeof raw.lastIntent === 'string' ? raw.lastIntent : null;
    state.lastReply = cleanText(raw.lastReply, 2000) || null;
    reconcileReminders(state, now);
    return state;
  }

  // Phase 1 shape: {reminder, dose, notes[], pending, events, stage}
  if (raw.reminder && Number.isFinite(raw.reminder.when)) {
    state.reminders.push({
      id: 'rem-legacy-1', kind: 'packing', when: raw.reminder.when,
      text: { en: 'Pack your blood pressure diary', te: 'మీ బీపీ డైరీ సర్దుకోండి' },
      done: Boolean(raw.reminder.done), missed: false, review: false
    });
  }
  if (Number.isFinite(raw.dose)) {
    state.doses.push({ id: 'dose-legacy-1', at: raw.dose, label: 'evening tablet' });
  }
  if (Array.isArray(raw.notes)) {
    for (const entry of raw.notes.slice(-200)) {
      if (typeof entry !== 'string' || !entry.trim()) continue;
      const text = entry.trim().slice(0, 500);
      if (/^save (a )?question/i.test(text) || /^ప్రశ్న నమోదు/.test(text)) {
        state.questions.push({ id: `q-legacy-${state.questions.length}`, text: text.replace(/^save (a )?question[: ]*/i, '').replace(/^ప్రశ్న నమోదు[: ]*/, ''), at: now.getTime() });
      } else if (/^log meal/i.test(text)) {
        state.notes.push({ id: `n-legacy-${state.notes.length}`, kind: 'meal', text: text.replace(/^log meal[: ]*/i, ''), at: now.getTime() });
      } else if (/^set goal/i.test(text)) {
        state.notes.push({ id: `n-legacy-${state.notes.length}`, kind: 'goal', text: text.replace(/^set goal[: ]*/i, ''), at: now.getTime() });
      } else if (/^remember allergy/i.test(text)) {
        state.notes.push({ id: `n-legacy-${state.notes.length}`, kind: 'allergy', text: text.replace(/^remember allergy[: ]*/i, ''), at: now.getTime() });
      } else if (/\?$/.test(text)) {
        state.questions.push({ id: `q-legacy-${state.questions.length}`, text, at: now.getTime() });
      } else {
        state.notes.push({ id: `n-legacy-${state.notes.length}`, kind: 'other', text, at: now.getTime() });
      }
    }
  }
  reconcileReminders(state, now);
  return state;
}

export const emergencyContacts = setupContacts;
export const activePrescriptionFor = activePrescription;
export const originalLine = (topic, lang, state) => topicLine(topic, lang, state);
