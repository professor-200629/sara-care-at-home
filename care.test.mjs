import test from 'node:test';
import assert from 'node:assert/strict';
import {
  respond, initial, migrate, parseTime, reconcileReminders, expire,
  formatWhen, visitDate, dateKey, VERSION
} from './care.mjs';

const friday10 = new Date(2026, 10, 27, 10); // Friday 27 Nov 2026, 10:00 local
const friday19 = new Date(2026, 10, 27, 19);

test('appointment-relative reminder follows conversation, updates only itself and survives reload', () => {
  const now = new Date(2026, 10, 30, 12);
  const s = initial();
  respond(s, 'Remind me Thursday evening to pack my diary', 'en-IN', now);
  respond(s, 'Seven', 'en-IN', now);
  const packing = { ...s.reminders[0] };
  assert.match(respond(s, 'When is my next appointment?', 'en-IN', now), /Friday at 9 AM/);
  assert.match(respond(s, 'Remind me 30 minutes before.', 'en-IN', now), /Friday at 8:30 AM/);
  assert.match(respond(s, 'Actually, remind me one hour before.', 'en-IN', now), /Friday at 8 AM/);
  assert.deepEqual(s.reminders.find(r => r.kind === 'packing'), packing);
  const appointment = s.reminders.find(r => r.kind === 'appointment');
  assert.equal(s.reminders.length, 2);
  assert.equal(appointment.when, new Date(2026, 11, 4, 8).getTime());
  const restored = migrate(JSON.parse(JSON.stringify(s)), now);
  assert.equal(restored.reminders.find(r => r.kind === 'appointment').when, appointment.when);
  assert.match(respond(restored, 'When is my next appointment?', 'en-IN', now), /Friday at 9 AM/);
  const reordered = initial();
  respond(reordered, 'Remind me 30 minutes before my appointment', 'en-IN', now);
  const originalTime = reordered.reminders[0].when;
  respond(reordered, 'Remind me Thursday evening to pack my diary', 'en-IN', now);
  respond(reordered, 'Seven', 'en-IN', now);
  respond(reordered, 'Actually, move the reminder to Wednesday at six in the evening', 'en-IN', now);
  assert.equal(reordered.reminders.find(r => r.kind === 'appointment').when, originalTime);
  assert.equal(new Date(reordered.reminders.find(r => r.kind === 'packing').when).getDay(), 3);
});

test('relative reminders do not guess context or silently schedule a past time', () => {
  const now = new Date(2026, 11, 4, 8, 45);
  const s = initial();
  assert.match(respond(s, 'Remind me 30 minutes before', 'en-IN', now), /Which appointment/);
  assert.equal(s.reminders.length, 0);
  respond(s, 'When is my appointment?', 'en-IN', now);
  assert.match(respond(s, 'Remind me 30 minutes or 4', 'en-IN', now), /Please repeat/);
  assert.equal(s.reminders.length, 0);
  assert.match(respond(s, 'Remind me 30 minutes before', 'en-IN', now), /already passed/);
  assert.equal(s.reminders.length, 0);
  assert.match(respond(s, 'Remind me 10 minutes before my appointment', 'en-IN', now), /Friday at 8:50 AM/);
  assert.equal(s.reminders.length, 1);
  respond(s, 'What does eGFR mean?', 'en-IN', now);
  assert.match(respond(s, 'Remind me 5 minutes before', 'en-IN', now), /Which appointment/);
  assert.equal(s.reminders[0].when, new Date(2026, 11, 4, 8, 50).getTime());
  assert.match(respond(s, 'Remind me 0 minutes before my appointment', 'en-IN', now), /between one minute and 24 hours/);
});

test('a direct help request starts the simulated drill without treating task help as an emergency', () => {
  const s = initial();
  assert.match(respond(s, 'Sara, help me.', 'en-IN', friday10), /Demo drill only.*No ambulance has been dispatched/);
  assert.equal(s.emergency.drill.events[0].key, 'dispatcher-request');
  const misheard = initial();
  assert.match(respond(misheard, 'Sir, help me.', 'en-IN', friday10), /Demo drill only/);
  const routine = initial();
  respond(routine, 'Help me with my appointment', 'en-IN', friday10);
  assert.equal(routine.emergency.drill, null);
});

test('main acceptance: Telugu appointment, source line, reminder, correction, reload', () => {
  const s = initial();
  assert.match(respond(s, 'Sara, నా appointment ఎప్పుడు?', 'te-IN', friday10), /శుక్రవారం/);
  assert.match(respond(s, 'Read the original line.', 'en-IN', friday10), /Friday at 9 AM/);
  assert.match(respond(s, 'Remind me Thursday evening to pack my diary.', 'en-IN', friday10), /What time on Thursday evening/);
  const saved = respond(s, 'Seven.', 'en-IN', friday10);
  assert.match(saved, /Thursday at 7 PM/);
  assert.match(saved, /Friday at 9 AM/);
  assert.equal(new Date(s.reminders[0].when).getDay(), 4);
  assert.equal(new Date(s.reminders[0].when).getHours(), 19);
  assert.match(respond(s, 'Actually, move the reminder to Wednesday at six in the evening.', 'en-IN', friday10), /Wednesday at 6 PM/);
  assert.equal(new Date(s.reminders[0].when).getDay(), 3);
  assert.equal(new Date(s.reminders[0].when).getHours(), 18);
  const restored = migrate(JSON.parse(JSON.stringify(s)), friday10);
  assert.equal(restored.reminders[0].when, s.reminders[0].when);
  assert.match(respond(restored, 'When is my appointment?', 'en-IN', friday10), /Friday at 9 AM/);
});

test('24-hour and mixed time formats are accepted', () => {
  const s = initial();
  respond(s, 'Remind me Friday at 18:00', 'en-IN', friday10);
  assert.equal(new Date(s.reminders[0].when).getHours(), 18);
  const t = initial();
  respond(t, 'రిమైండర్ గురువారం సాయంత్రం 7:30', 'te-IN', friday10);
  assert.equal(new Date(t.reminders[0].when).getDay(), 4);
  assert.equal(new Date(t.reminders[0].when).getHours(), 19);
  assert.equal(new Date(t.reminders[0].when).getMinutes(), 30);
  const u = initial();
  respond(u, 'Remind me Thursday at 7', 'en-IN', friday10);
  assert.match(respond(u, 'evening', 'en-IN', friday10), /Thursday at 7 PM/);
});

test('pending reminder asks one short question and does not swallow a new subject', () => {
  const s = initial();
  assert.match(respond(s, 'Remind me Thursday evening', 'en-IN', friday10), /What time on Thursday evening/);
  assert.equal(s.pending.kind, 'reminder');
  assert.match(respond(s, 'When is my appointment?', 'en-IN', friday10), /Friday at 9 AM/);
  assert.equal(s.pending, null, 'subject change clears the stale draft');
  assert.equal(s.reminders.length, 0);
});

test('dose logging is not swallowed by a pending reminder', () => {
  const s = initial();
  respond(s, 'Remind me Thursday evening', 'en-IN', friday19);
  assert.match(respond(s, 'I took my evening tablet', 'en-IN', friday19), /Saved your report/);
  assert.equal(s.doses.length, 1);
  assert.equal(s.pending, null);
});

test('repeat, correct that and cancel are predictable', () => {
  const s = initial();
  respond(s, 'When is my appointment?', 'en-IN', friday10);
  assert.match(respond(s, 'repeat', 'en-IN', friday10), /Friday at 9 AM/);
  assert.match(respond(s, 'correct that', 'en-IN', friday10), /nothing to correct/i);
  respond(s, 'Remind me Thursday evening', 'en-IN', friday10);
  respond(s, 'Seven.', 'en-IN', friday10);
  assert.match(respond(s, 'correct that', 'en-IN', friday10), /What day and time/);
  assert.match(respond(s, 'Wednesday at 8 PM', 'en-IN', friday10), /Wednesday at 8 PM/);
  respond(s, 'Remind me Thursday evening', 'en-IN', friday10);
  assert.match(respond(s, 'cancel', 'en-IN', friday10), /Cancelled/);
  assert.equal(s.pending, null);
});

test('ambiguous time is rejected and a past time is not silently moved', () => {
  const s = initial();
  assert.match(respond(s, 'remind me Thursday at 12', 'en-IN', friday10), /morning or evening/);
  assert.equal(s.reminders.length, 0);
  assert.match(respond(s, 'remind me Friday at 99 pm', 'en-IN', friday10), /between 1 and 12/);
  assert.equal(s.reminders.length, 0);
  const past = new Date(2026, 10, 27, 21);
  assert.match(respond(initial(), 'remind me today at 7 PM', 'en-IN', past), /already passed today/);
});

test('Night Guide: empty log never suggests another dose', () => {
  const s = initial();
  const reply = respond(s, 'Did I log my evening tablet?', 'en-IN', friday19);
  assert.match(reply, /I have no entry for tonight/);
  assert.match(reply, /will not suggest another dose/);
  assert.doesNotMatch(reply, /take another|take one|you should take/i);
});

test('Night Guide: log, duplicate, correct, undo, midnight rollover', () => {
  const s = initial();
  respond(s, 'I took my evening tablet', 'en-IN', friday19);
  assert.equal(s.doses.length, 1);
  assert.match(respond(s, 'Did I log my evening tablet?', 'en-IN', friday19), /7:00 pm/);
  assert.match(respond(s, 'I took my evening tablet', 'en-IN', friday19), /already reported/);
  assert.equal(s.doses.length, 1);
  assert.match(respond(s, 'correct dose to 8 PM', 'en-IN', new Date(2026, 10, 27, 22)), /8:00 pm/);
  assert.equal(new Date(s.doses[0].at).getHours(), 20);
  assert.match(respond(s, 'Did I log my tablet?', 'en-IN', new Date(2026, 10, 28, 0, 30)), /no entry for tonight/);
  respond(s, 'undo dose', 'en-IN', friday19);
  assert.equal(s.doses.length, 0);
});

test('clinician questions survive medicine keywords and meal-note clearing', () => {
  const s = initial();
  assert.match(respond(s, 'Save question: should I bring my tablet?', 'en-IN', friday10), /Question saved/);
  assert.equal(s.questions.length, 1);
  assert.match(s.questions[0].text, /should I bring my tablet/);
  respond(s, 'log meal rice and dal', 'en-IN', friday10);
  respond(s, 'set goal walk daily', 'en-IN', friday10);
  respond(s, 'remember allergy peanuts', 'en-IN', friday10);
  respond(s, 'Clear my meal notes', 'en-IN', friday10);
  assert.equal(s.notes.filter(n => n.kind === 'meal').length, 0);
  assert.equal(s.notes.length, 2);
  assert.equal(s.questions.length, 1);
  assert.match(respond(s, 'my questions', 'en-IN', friday10), /should I bring my tablet/);
  assert.doesNotMatch(respond(s, 'read my notes', 'en-IN', friday10), /should I bring my tablet/);
});

test('notes can be reviewed and deleted without touching questions', () => {
  const s = initial();
  respond(s, 'Save question: is my BP okay?', 'en-IN', friday10);
  respond(s, 'log meal idli', 'en-IN', friday10);
  assert.match(respond(s, 'what do you remember', 'en-IN', friday10), /1 note/);
  assert.match(respond(s, 'delete my data', 'en-IN', friday10), /deleted/);
  assert.equal(s.notes.length, 0);
  assert.equal(s.questions.length, 0);
});

test('newer sample prescription flags medicine reminders but not the visit', () => {
  const s = initial();
  respond(s, 'Remind me to take my tablet at 7 PM', 'en-IN', friday10);
  respond(s, 'Thursday', 'en-IN', friday10);
  assert.equal(s.reminders[0].kind, 'medicine');
  assert.equal(s.reminders[0].review, false);
  const reply = respond(s, 'The clinic sent a new prescription', 'en-IN', friday10);
  assert.match(reply, /flagged for review/);
  assert.equal(s.reminders[0].review, true);
  assert.match(respond(s, 'read the original line', 'en-IN', friday10), /Sample BP tablet 5 mg/);
  assert.match(respond(s, 'When is my appointment?', 'en-IN', friday10), /Friday at 9 AM/);
});

test('lab term is explained in plain language and the original line is available', () => {
  const s = initial();
  const plain = respond(s, 'What does eGFR mean?', 'en-IN', friday10);
  assert.match(plain, /kidneys filter waste/);
  assert.match(plain, /not a diagnosis/);
  assert.match(plain, /clinician/);
  assert.match(respond(s, 'Read the original line', 'en-IN', friday10), /eGFR 72/);
});

test('emergency drill order, all four outcomes, and truthful statuses', () => {
  for (const neighbor of ['answered', 'missed']) {
    for (const family of ['answered', 'missed']) {
      const s = initial();
      respond(s, 'Sara, my chest feels tight. Please call an ambulance.', 'en-IN', friday10);
      const drill = s.emergency.drill;
      assert.equal(drill.active, true);
      assert.equal(drill.stage, 'neighbor');
      assert.equal(drill.events[0].key, 'dispatcher-request');
      assert.equal(drill.events[0].status, 'request-sent');
      assert.equal(drill.dispatcherConfirmed, false);
      respond(s, `neighbor ${neighbor}`, 'en-IN', friday10);
      assert.equal(drill.stage, 'family');
      respond(s, `family ${family}`, 'en-IN', friday10);
      assert.equal(drill.active, false);
      assert.equal(drill.dispatcherConfirmed, false);
      assert.equal(drill.textSent, family === 'missed');
      assert.equal(drill.events.filter(e => e.key === 'family-text').length, family === 'missed' ? 1 : 0);
      assert.equal(drill.events.some(event => event.key === 'dispatcher-confirm'), false);
      assert.match(respond(s, 'When is my appointment?', 'en-IN', friday10), /Friday at 9 AM/);
    }
  }
});

test('emergency drill handles already-called, duplicates, cancel and timeout', () => {
  const already = initial();
  respond(already, 'my son already called an ambulance', 'en-IN', friday10);
  assert.equal(already.emergency.drill, null);

  const s = initial();
  respond(s, 'Call an ambulance', 'en-IN', friday10);
  const before = s.emergency.drill.events.length;
  assert.match(respond(s, 'Call an ambulance', 'en-IN', friday10), /already running/);
  assert.equal(s.emergency.drill.events.length, before);
  respond(s, 'neighbor answered', 'en-IN', friday10);
  assert.match(respond(s, 'my son already called an ambulance', 'en-IN', friday10), /will not start another drill/);
  assert.equal(s.emergency.drill.active, false);

  const cancelled = initial();
  respond(cancelled, 'call an ambulance', 'en-IN', friday10);
  assert.match(respond(cancelled, 'cancel', 'en-IN', friday10), /Drill cancelled/);
  assert.equal(cancelled.emergency.drill.active, false);

  const timed = initial();
  respond(timed, 'call an ambulance', 'en-IN', friday10);
  const message = expire(timed, new Date(friday10.getTime() + 61000));
  assert.match(message, /timed out/);
  assert.equal(timed.emergency.drill.active, false);
  assert.equal(timed.emergency.drill.events.at(-1).status, 'timed-out');
  assert.match(respond(timed, 'When is my appointment?', 'en-IN', friday10), /Friday at 9 AM/);
});

test('emergency setup names contacts and authorized information', () => {
  const s = initial();
  const reply = respond(s, 'Who will you call in an emergency?', 'en-IN', friday10);
  assert.match(reply, /Lakshmi/);
  assert.match(reply, /Ravi/);
  assert.match(reply, /your name/);
  assert.match(reply, /fictional location/);
  s.emergency.setup.familyId = 'priya';
  s.emergency.setup.share.location = false;
  const changed = respond(s, 'Who will you call in an emergency?', 'te-IN', friday10);
  assert.match(changed, /Priya/);
  assert.doesNotMatch(changed, /కల్పిత చిరునామా/);
});

test('Phase 1 data migrates conservatively and pending/stage are reset', () => {
  const now = friday10;
  const legacy = {
    reminder: { when: now.getTime() + 3600000, done: false },
    dose: now.getTime(),
    notes: ['log meal rice', 'save question should I bring my tablet?', 'set goal walk', 'plain note'],
    pending: { day: 4 }, events: ['old'], stage: 1
  };
  const s = migrate(legacy, now);
  assert.equal(s.version, VERSION);
  assert.equal(s.reminders.length, 1);
  assert.equal(s.doses.length, 1);
  assert.deepEqual(s.notes.map(n => n.kind), ['meal', 'goal', 'other']);
  assert.deepEqual(s.questions.map(q => q.text), ['should I bring my tablet?']);
  assert.equal(s.pending, null);
  assert.equal(s.emergency.drill, null);
});

test('migration validates malformed v2 data and drops invalid entries', () => {
  const s = migrate({
    version: VERSION,
    reminders: [{ when: 'soon' }, { when: 123, kind: 'medicine' }, null],
    doses: [{ at: 'x' }, { at: 456 }],
    notes: [{ kind: 'meal', text: '' }, { kind: 'meal', text: 'ok' }],
    questions: [{ text: 'q?' }],
    emergency: { setup: { neighborId: 'evil', familyId: 'ravi', share: { name: 'yes' } } }
  }, friday10);
  assert.equal(s.reminders.length, 1);
  assert.equal(s.doses.length, 1);
  assert.equal(s.notes.length, 1);
  assert.equal(s.questions.length, 1);
  assert.equal(s.emergency.setup.neighborId, 'lakshmi');
  assert.equal(s.emergency.setup.share.name, true);
  assert.equal(s.emergency.setup.share.reason, false);
});

test('stale reminders are marked missed, never newly due', () => {
  const s = initial();
  s.reminders.push({ id: 'r1', kind: 'packing', when: friday10.getTime() - 120000, text: { en: 'x', te: 'x' }, done: false, missed: false, review: false });
  assert.equal(reconcileReminders(s, friday10), true);
  assert.equal(s.reminders[0].done, true);
  assert.equal(s.reminders[0].missed, true);
  assert.equal(reconcileReminders(s, friday10), false);
});

test('parseTime covers English, Telugu, 24-hour and invalid input', () => {
  assert.equal(parseTime('Thursday at 7 pm').hour24, 19);
  assert.equal(parseTime('గురువారం సాయంత్రం ఏడు').hour24, 19);
  assert.equal(parseTime('18:30').hour24, 18);
  assert.equal(parseTime('18:30').minute, 30);
  assert.equal(parseTime('12 am').hour24, 0);
  assert.equal(parseTime('12 pm').hour24, 12);
  assert.equal(parseTime('99 pm').invalid, true);
  assert.equal(parseTime('hello').hasTime, false);
});

test('date helpers return the next Friday 9 AM and stable local keys', () => {
  const visit = visitDate(friday10);
  assert.equal(visit.getDay(), 5);
  assert.equal(visit.getHours(), 9);
  assert.ok(visit > friday10);
  assert.match(formatWhen(visit.getTime(), 'en-IN'), /Friday at 9 AM/);
  assert.equal(dateKey(new Date(2026, 10, 27)), '2026-11-27');
});

test('Telugu controls and distinguishable contact replies exist', () => {
  const s = initial();
  assert.match(respond(s, 'నా appointment ఎప్పుడు?', 'te-IN', friday10), /శుక్రవారం/);
  respond(s, 'అంబులెన్స్ పిలువు', 'te-IN', friday10);
  const drill = s.emergency.drill;
  assert.ok(drill.active);
  respond(s, 'పొరుగువారు స్పందించారు', 'te-IN', friday10);
  assert.equal(drill.neighborOutcome, 'answered');
  assert.match(respond(s, 'కుటుంబ సభ్యులు స్పందించలేదు', 'te-IN', friday10), /అనుకరణ సందేశం/);
  assert.equal(drill.textSent, true);
});

test('current plan, patient report, duplicate and daily history in both languages', () => {
  for (const [lang, plan, report, history] of [
    ['en-IN', 'Sara, what medicine is on my plan today?', 'I took it.', 'Did I already log it?'],
    ['te-IN', 'నా plan లో మందు ఏమిటి?', 'అది తీసుకున్నాను', 'ఇప్పటికే నమోదు చేశానా?']
  ]) {
    const s = initial();
    for (const rx of s.prescriptions) {
      s.activePrescriptionId = rx.id;
      assert.ok(respond(s, plan, lang, friday19).includes(rx.items[0][lang.slice(0, 2)]));
      respond(s, report, lang, friday19);
      respond(s, report, lang, friday19);
      const restored = migrate(JSON.parse(JSON.stringify(s)), friday19);
      respond(restored, history, lang, friday19);
      assert.equal(restored.lastIntent, 'dose-query');
      assert.equal(restored.doses.length, 1);
      assert.equal(restored.doses[0].at, friday19.getTime());
      s.doses = [];
    }
  }
});

test('unknown medicine, ambiguous pronoun and questions cannot create a dose report', () => {
  const s = initial();
  for (const text of ['I took it', 'I took a blue tablet', 'I took my evening tablet?']) {
    assert.match(respond(s, text), /Which tablet/);
    assert.equal(s.doses.length, 0);
  }
  respond(s, 'I took my sample BP tablet');
  assert.equal(s.doses.length, 1);
});

test('drill uses selected contact and authorized details; wrong or repeated outcomes do not advance it', () => {
  const s = initial();
  Object.assign(s.emergency.setup, { familyId: 'priya', share: { name: false, reason: true, location: false } });
  assert.match(respond(s, 'Sara, help. I’m having trouble breathing.'), /No ambulance has been dispatched.*Live location unavailable/);
  respond(s, 'family answered');
  assert.equal(s.emergency.drill.stage, 'neighbor');
  respond(s, 'neighbor missed');
  respond(s, 'neighbor missed');
  assert.equal(s.emergency.drill.active, true);
  assert.equal(s.emergency.drill.events.filter(e => e.key === 'neighbor-text').length, 1);
  respond(s, 'my son answered the call');
  assert.equal(s.emergency.drill.active, true);
  const reply = respond(s, 'my daughter answered the call');
  assert.match(reply, /Hello Priya.*asked for help/);
  assert.doesNotMatch(reply, /Amma|Rose Lane|address/);
  assert.equal(s.emergency.drill.events.filter(e => e.key === 'family-text').length, 0);
});

test('allergy recall reads only saved allergy notes', () => {
  const s = initial();
  assert.match(respond(s, 'What allergy is saved?'), /No allergy is recorded/);
  respond(s, 'Log meal rice');
  respond(s, 'Remember allergy peanuts');
  assert.equal(respond(s, 'What allergy is saved?'), 'Saved allergy notes: peanuts');
});
