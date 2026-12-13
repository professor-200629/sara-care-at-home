// Sara's single source of truth: one state object, saved on the phone, changed only through functions here.
import { useSyncExternalStore } from 'react'
import type { Action, AppState, Appointment, Contact, DoseLog, DraftPlan, Medicine, MissedNote, TreatmentPlan } from './types'
import { addDays, atTime, dateKey, hhmm, shortTime, uid } from './time'
import * as native from '../native/bridge'
import { clearDraftReport, dropDraftPhoto, getDraftReport, unsettled } from './draft'
import { clearImages, deleteImage } from './images'
import { dosesFor } from './doses'
import { escalation, MISSED, takenAfterText } from './missed'
import { isAlarm, reminderTimes } from './reminders'
import { spokenTime } from '../brain/datetime'
import { plansWithAdvice } from '../brain/facts'
import { toYou, writtenLang } from '../brain/text'

const LS_KEY = 'sara.state.v1'

export function emptyState(): AppState {
  return {
    version: 1,
    profile: { name: '', conditions: [], allergies: [], language: 'en', onboarded: false },
    contacts: [],
    emergencyOrder: [],
    medicines: [],
    doseLog: [],
    missed: [],
    plans: [],
    appointments: [],
    reminders: [],
    checkIns: [],
    water: {},
    meals: [],
    records: [],
    memory: [],
    chat: [],
    settings: {
      aiEnabled: true,
      memoryConsent: false,
      emergencyMode: 'simulation',
      nightGuideAuto: true,
      textScale: 1,
      waterGoal: 8,
      speechRate: 0.95,
      handsFree: true,
    },
  }
}

function load(): AppState {
  const raw = localStorage.getItem(LS_KEY) ?? native.loadBackup()
  if (!raw) return emptyState()
  try {
    const s = JSON.parse(raw) as AppState
    const base = emptyState()
    return { ...base, ...s, profile: { ...base.profile, ...s.profile }, settings: { ...base.settings, ...s.settings } }
  } catch {
    return emptyState()
  }
}

let state: AppState = load()
const listeners = new Set<() => void>()
let backupTimer: number | undefined

export function getState() { return state }

export function setState(fn: (s: AppState) => AppState) {
  const next = fn(state)
  if (next === state) return
  state = next
  // Conversations are kept on the phone only with the person's consent (Settings → Let Sara remember).
  const json = JSON.stringify(state.settings.memoryConsent ? state : { ...state, chat: [] })
  localStorage.setItem(LS_KEY, json)
  window.clearTimeout(backupTimer)
  backupTimer = window.setTimeout(() => native.saveBackup(json), 800)
  listeners.forEach(l => l())
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
/** Re-renders on every change and picks during render, so picks may build new arrays safely. */
export function useStore<T>(pick: (s: AppState) => T): T {
  return pick(useSyncExternalStore(subscribe, getState))
}

// ---------------- medicines & doses ----------------

export { alreadyTaking, dosesFor, medActiveOn, type DoseSlot, type DoseStatusView } from './doses'

export function markDose(medId: string, time: string, status: 'taken' | 'skipped' | 'missed', date = dateKey()) {
  setState(s => ({
    ...s,
    doseLog: [
      ...s.doseLog.filter(l => !(l.medId === medId && l.date === date && l.time === time)),
      { id: uid(), medId, date, time, status, at: Date.now() },
    ],
  }))
}

export function undoDose(medId: string, time: string, date = dateKey()) {
  setState(s => ({ ...s, doseLog: s.doseLog.filter(l => !(l.medId === medId && l.date === date && l.time === time)) }))
}

type Told<T extends native.NativeEvent['type']> = Extract<native.NativeEvent, { type: T }>
/** The phone: this dose rang twice and nobody answered. With `text`: a text for the family was given to the phone. */
export function noteMissed(e: Told<'dose'>) {
  const id = `med:${e.medId}:${e.date}:${e.time}`
  setState(s => {
    const old = s.missed.find(n => n.id === id)
    const note: MissedNote = { ...old, id, medId: e.medId, date: e.date, time: e.time, rang: e.rang ?? old?.rang ?? [], ...(e.text ? { to: e.to, text: old?.text ?? { state: e.text, at: e.at } } : {}) }
    return { ...s, missed: [...s.missed.filter(n => n.id !== id), note].slice(-60) }
  })
}
/** The phone: what became of that text, or of the one that says "confirmed now". */
export function noteText(e: Told<'doseText'>) {
  const told = { state: e.state, at: e.at, ...(e.reason ? { reason: e.reason } : {}) }
  setState(s => ({ ...s, missed: s.missed.map(n => (e.ids.includes(n.id) ? { ...n, [e.back ? 'back' : 'text']: told } : n)) }))
}

/** Share of scheduled doses taken over the last `days` days (today counts only doses whose time has passed). */
export function adherence(s: AppState, days = 7, now = new Date()) {
  let due = 0, taken = 0
  for (let i = 0; i < days; i++) {
    const date = addDays(dateKey(now), -i)
    for (const slot of dosesFor(s, date, now)) {
      if (slot.status === 'upcoming' || slot.status === 'due') continue
      due++
      if (slot.status === 'taken') taken++
    }
  }
  return { due, taken, pct: due ? Math.round((taken / due) * 100) : null }
}

// ---------------- plans ----------------

export function savePlan(draft: DraftPlan, source: TreatmentPlan['source']) {
  if (unsettled(draft)) throw new Error('unsettled') // the screen asks first; this is the last door before a wrong reminder
  const planId = uid()
  const start = dateKey()
  const end = draft.durationDays ? addDays(start, draft.durationDays - 1) : undefined
  const plan: TreatmentPlan = {
    id: planId,
    title: draft.title || 'Treatment plan',
    doctor: draft.doctor,
    startDate: start,
    endDate: end,
    precautions: draft.precautions,
    nutrition: draft.nutrition,
    routines: draft.routines,
    followUps: draft.followUps.map(f => f.text),
    notes: draft.notes,
    source,
    confirmedAt: Date.now(),
  }
  const meds: Medicine[] = draft.medicines.map(({ days, replaces: _, unsure: __, ...m }) => ({ ...m, id: uid(), planId, active: true, addedAt: Date.now(), startDate: start, endDate: days ? addDays(start, days - 1) : end }))
  const appts: Appointment[] = draft.followUps.filter(f => f.at).map(f => ({ id: uid(), doctor: draft.doctor || 'Doctor', at: f.at!, notes: f.text }))
  const replaced = new Set(draft.medicines.map(m => m.replaces))
  const old = (m: Medicine) => (replaced.has(m.id) ? { ...m, active: false, endDate: start } : m)
  setState(s => ({ ...s, plans: [...s.plans, plan], medicines: [...s.medicines.map(old), ...meds], appointments: [...s.appointments, ...appts] }))
  return plan
}

// ---------------- brain actions ----------------

/** Performs a non-UI action from the brain. Returns false for actions the UI must handle itself (navigate, emergency, call, plan). */
export function performAction(a: Action): boolean {
  switch (a.type) {
    case 'dose.mark': markDose(a.medId, a.time, a.status, a.date); return true
    case 'appointment.add': setState(s => ({ ...s, appointments: [...s.appointments, { ...a.appointment, id: uid() }] })); return true
    case 'appointment.update': setState(s => ({ ...s, appointments: s.appointments.map(x => x.id === a.id ? { ...x, ...a.changes } : x) })); return true
    case 'appointment.cancel': setState(s => ({ ...s, appointments: s.appointments.filter(x => x.id !== a.id) })); return true
    case 'reminder.add': {
      const r = a.reminder
      setState(s => s.reminders.some(x => x.text.toLowerCase() === r.text.toLowerCase() && x.at === r.at && x.every === r.every) ? s
        // One-time reminders that rang more than a day ago are cleared out here.
        : { ...s, reminders: [...s.reminders.filter(x => x.every || new Date(x.at).getTime() > Date.now() - 86400000), { ...r, id: uid() }] })
      return true
    }
    case 'reminder.update': setState(s => ({ ...s, reminders: s.reminders.map(x => x.id === a.id ? { ...x, ...a.changes } : x) })); return true
    case 'reminder.cancel': setState(s => ({ ...s, reminders: s.reminders.filter(x => x.id !== a.id) })); return true
    case 'checkin.add': setState(s => ({ ...s, checkIns: [...s.checkIns, { id: uid(), at: Date.now(), feeling: a.feeling, symptoms: a.symptoms, note: a.note }] })); return true
    case 'water.add': addWater(a.glasses); return true
    case 'meal.add': setState(s => ({ ...s, meals: [...s.meals, { id: uid(), at: Date.now(), kind: a.kind, text: a.text }] })); return true
    case 'memory.add':
      if (!state.settings.memoryConsent) return true
      setState(s => ({ ...s, memory: [...s.memory, { id: uid(), at: Date.now(), text: a.text, source: 'sara' }] }))
      return true
    case 'report.keep': {
      const d = getDraftReport()
      if (!d || d.photo) return true // a reading on the Reports screen waits for its own Save
      const { spoken: _, ...reading } = d.reading
      if (a.keep) setState(s => ({ ...s, records: [...s.records, { ...reading, id: uid(), at: Date.now() }] }))
      clearDraftReport()
      return true
    }
    case 'photo.forget': {
      const id = a.recordId ?? getDraftReport()?.replaces // a photo that was saved unread and is being read now is on the phone already
      if (!a.recordId) dropDraftPhoto()
      const r = state.records.find(x => x.id === id)
      if (r?.imageKey) void deleteImage(r.imageKey).catch(() => {})
      // A photo Sara never read is all there is of that record: it goes whole.
      setState(s => ({ ...s, records: s.records.flatMap(x => x !== r ? [x] : x.summary || x.items?.length ? [{ ...x, imageKey: undefined }] : []) }))
      return true
    }
    default: return false
  }
}

export function addWater(glasses: number, date = dateKey()) {
  setState(s => ({ ...s, water: { ...s.water, [date]: Math.max(0, (s.water[date] ?? 0) + glasses) } }))
}

export function upsertContact(c: Contact) {
  setState(s => {
    const exists = s.contacts.some(x => x.id === c.id)
    const contacts = exists ? s.contacts.map(x => (x.id === c.id ? c : x)) : [...s.contacts, c]
    // Re-sort every time: a role change (family → neighbour) must move them in the founder's order.
    const order = sortOrder(exists ? s.emergencyOrder : [...s.emergencyOrder, c.id], contacts)
    return { ...s, contacts, emergencyOrder: order.filter(id => contacts.some(x => x.id === id)) }
  })
}

/** Founder rule: neighbours are called before family. Within a role, keep the person's own order. */
function sortOrder(ids: string[], contacts: Contact[]) {
  const rank = (id: string) => {
    const r = contacts.find(c => c.id === id)?.role
    return r === 'neighbour' ? 0 : r === 'family' ? 1 : 2
  }
  return [...ids].sort((a, b) => rank(a) - rank(b))
}

export function removeContact(id: string) {
  setState(s => ({ ...s, contacts: s.contacts.filter(c => c.id !== id), emergencyOrder: s.emergencyOrder.filter(x => x !== id) }))
}

export function emergencyContacts(s: AppState): Contact[] {
  const ordered = s.emergencyOrder.map(id => s.contacts.find(c => c.id === id)).filter(Boolean) as Contact[]
  return ordered.filter(c => c.role === 'neighbour' || c.role === 'family')
}

// ---------------- reminders ----------------

/** `emergency`: one is running, and nobody is texted about a medicine meanwhile. */
export function reminderPayload(s: AppState, now = new Date(), emergency = false): native.ReminderPayload[] {
  const te = s.profile.language === 'te'
  const out: native.ReminderPayload[] = []
  // 14 days ahead so reminders keep going when the app isn't opened; from yesterday for a late-night dose still in its window.
  for (let d = -1; d < 14; d++) {
    const date = addDays(dateKey(now), d)
    for (const slot of dosesFor(s, date, now)) {
      if (slot.log) continue
      const at = atTime(date, slot.time).getTime()
      // The phone treats a dropped reminder as finished (repeat and family text cancelled): keep unmarked doses for 2 h.
      if (at < now.getTime() - 2 * 3600000) continue
      const m = slot.med
      const what = [m.name, m.strength].filter(Boolean).join(' ')
      out.push({
        id: `med:${m.id}:${date}:${slot.time}`,
        kind: 'med',
        title: te ? `మందు సమయం: ${what}` : `Time for ${what}`,
        body: `${m.dose}${m.withFood !== 'any' ? `, ${withFoodText(m.withFood, s.profile.language)}` : ''}`,
        spoken: te
          ? `${s.profile.name ? s.profile.name + ' గారు, ' : ''}మందు వేసుకునే సమయం అయ్యింది. ${what}, ${m.dose}.`
          : `${s.profile.name ? s.profile.name + ', ' : ''}it's time for your ${what}. ${m.dose}${m.withFood === 'after' ? ', after food' : m.withFood === 'before' ? ', before food' : ''}.`,
        ask: te
          ? `${s.profile.name ? s.profile.name + ' గారు, ' : ''}${what} వేసుకున్నారా? అవును లేదా లేదు అని చెప్పండి.`
          : `${s.profile.name ? s.profile.name + ', ' : ''}did you take your ${what}? Please say yes or no.`,
        lang: s.profile.language,
        at,
        medId: m.id,
        time: slot.time,
        date,
        againMin: MISSED.againMin,
        missedMin: MISSED.textMin,
        escalate: emergency ? undefined : escalation(s, m, slot.time),
      })
    }
  }
  if (!emergency) for (const { note, at, tell } of takenAfterText(s, now)) {
    out.push({ id: note.id, kind: 'taken', title: '', body: '', spoken: '', lang: s.profile.language, at, escalate: tell })
  }
  // Once a day, without a voice: what the doctor said about food, habits and care. Tapping it opens the plan.
  for (let d = 0; d < 14; d++) {
    const at = atTime(addDays(dateKey(now), d), '09:00')
    const points = plansWithAdvice(s, at).flatMap(p => [...p.nutrition, ...p.precautions, ...p.routines])
    if (at.getTime() <= now.getTime() || !points.length) continue
    out.push({
      id: `advice:${dateKey(at)}`,
      kind: 'advice',
      title: te ? 'ఈరోజు కోసం డాక్టర్ సలహా' : "Your doctor's advice for today",
      body: points.slice(0, 4).map(x => x.replace(/\.$/, '')).join('. '),
      spoken: '',
      lang: s.profile.language,
      at: at.getTime(),
    })
  }
  for (const a of s.appointments) {
    const at = new Date(a.at).getTime()
    for (const [lead, label] of [[24 * 60, te ? 'రేపు' : 'tomorrow'], [120, te ? '2 గంటల్లో' : 'in 2 hours']] as const) {
      const when = at - lead * 60000
      if (when <= now.getTime() || when > now.getTime() + 14 * 86400000) continue
      out.push({
        id: `appt:${a.id}:${lead}`,
        kind: 'appointment',
        title: te ? `డాక్టర్ అపాయింట్‌మెంట్ ${label}` : `Doctor's appointment ${label}`,
        body: [a.doctor, a.place, shortTime(hhmm(new Date(a.at)), s.profile.language)].filter(Boolean).join(', '),
        spoken: te ? `గుర్తు చేస్తున్నాను: ${a.doctor} తో మీ అపాయింట్‌మెంట్ ${label}.` : `A reminder: your appointment with ${a.doctor} is ${label}.`,
        lang: s.profile.language,
        at: when,
      })
    }
  }
  // Soonest first and after the medicines: the phone keeps 500, so only a far day of an hourly one can fall off.
  const own: typeof out = []
  for (const r of s.reminders) {
    const lang = writtenLang(r.text, s.profile.language) // her voice reads the language it was said in
    const name = s.profile.name ? (lang === 'te' ? `${s.profile.name} గారు, ` : `${s.profile.name}, `) : ''
    for (const at of reminderTimes(r, now)) {
      if (at < now.getTime() - 2 * 3600000) continue // kept 2 h like a dose, or its notification and Snooze would vanish
      const clock = spokenTime(hhmm(new Date(at)), lang)
      own.push({
        id: `own:${r.id}`,
        kind: 'reminder',
        title: r.text ? toYou(r.text).replace(/^./, x => x.toUpperCase()) : lang === 'te' ? 'అలారం' : 'Alarm',
        body: lang === 'te' ? 'మీరు గుర్తు చేయమన్నారు' : 'You asked Sara to remind you',
        spoken: isAlarm(r) // said again and again, also after a snooze: no "it is 7 now"
          ? (lang === 'te' ? `${name}ఇది మీరు ${clock} పెట్టమన్న అలారం.` : `${name}this is your alarm for ${clock}.`) + (r.text ? ` ${toYou(r.text).replace(/^./, x => x.toUpperCase())}.` : '')
          : lang === 'te' ? `${name}మీరు గుర్తు చేయమన్నది: ${r.text}.` : `${name}a reminder: ${toYou(r.text)}.`,
        lang,
        at,
        ...(isAlarm(r) ? { alarm: true } : {}),
      })
    }
  }
  out.push(...own.sort((x, y) => x.at - y.at))
  return out
}

export function withFoodText(w: Medicine['withFood'], lang: 'en' | 'te') {
  const en = { before: 'before food', after: 'after food', with: 'with food', any: '' }
  const te = { before: 'భోజనానికి ముందు', after: 'భోజనం తర్వాత', with: 'భోజనంతో', any: '' }
  return (lang === 'te' ? te : en)[w]
}

let lastSync = ''
export function syncRemindersNow(emergency = false) {
  const payload = reminderPayload(state, new Date(), emergency)
  const key = JSON.stringify(payload)
  if (key === lastSync) return
  lastSync = key
  native.syncReminders(payload)
  // Android 13+ shows no reminder without notification permission: ask once per launch, when there is something to remind.
  if (payload.length && !askedNotifications && native.permissions()?.notifications === false) {
    askedNotifications = true
    native.requestPermissions(['notifications'])
  }
}
let askedNotifications = false

// ---------------- demo profile ----------------

/** Fictional household for demos and the hackathon video. Numbers are clearly fake; emergency mode stays simulation. */
export function loadDemo() {
  const today = dateKey()
  const planId = uid()
  const start = addDays(today, -7) // a week of history so the demo shows progress
  const end = addDays(start, 89)
  const neighbour: Contact = { id: uid(), name: 'Priya', relation: 'Next-door neighbour', phone: '+91 90000 00001', role: 'neighbour', missedDoseAlerts: false, shareUpdates: false }
  const son: Contact = { id: uid(), name: 'Ravi', relation: 'Son, Bengaluru', phone: '+91 90000 00002', role: 'family', missedDoseAlerts: true, shareUpdates: true }
  const daughter: Contact = { id: uid(), name: 'Anjali', relation: 'Daughter, Hyderabad', phone: '+91 90000 00003', role: 'family', missedDoseAlerts: true, shareUpdates: true }
  const doctor: Contact = { id: uid(), name: 'Dr. Ramesh Kumar', relation: 'Physician, SVIMS', phone: '+91 90000 00004', role: 'doctor', missedDoseAlerts: false, shareUpdates: false }
  const meds: Medicine[] = [
    { id: uid(), name: 'Amlodipine', strength: '5 mg', dose: '1 tablet', times: ['08:00'], withFood: 'after', startDate: start, endDate: end, planId, active: true },
    { id: uid(), name: 'Metformin', strength: '500 mg', dose: '1 tablet', times: ['08:30', '20:30'], withFood: 'after', startDate: start, endDate: end, planId, active: true },
    { id: uid(), name: 'Atorvastatin', strength: '10 mg', dose: '1 tablet', times: ['21:30'], withFood: 'any', instructions: 'At night', startDate: start, endDate: end, planId, active: true },
  ]
  const inDays = (n: number, t: string) => `${addDays(today, n)}T${t}`
  setState(s => ({
    ...s,
    profile: {
      name: 'Lakshmi', age: 68, sex: 'female', bloodGroup: 'B+',
      conditions: ['High blood pressure', 'Type 2 diabetes'], allergies: ['Penicillin'],
      address: 'Door 12-4, Gandhi Road, Tirupati', language: s.profile.language, onboarded: true,
    },
    contacts: [neighbour, son, daughter, doctor],
    emergencyOrder: [neighbour.id, son.id, daughter.id],
    medicines: meds,
    plans: [{
      id: planId, title: 'Blood pressure & sugar care', doctor: 'Dr. Ramesh Kumar', startDate: start, endDate: end,
      precautions: ['Check blood pressure every morning', 'Walk 30 minutes, slow pace', 'If you have chest pain, call 112 at once', 'If you feel dizzy, sit down and rest'],
      nutrition: ['Less salt, under one teaspoon a day', 'No sweets or sugary drinks', 'More vegetables, millets and dal'],
      routines: ['Morning BP check before breakfast', 'Evening walk at 5 PM'],
      followUps: ['Review with blood sugar report after 3 months'],
      source: 'typed', confirmedAt: Date.now(),
    }],
    appointments: [
      { id: uid(), doctor: 'Dr. Ramesh Kumar', specialty: 'General physician', place: 'SVIMS, Tirupati', at: inDays(5, '10:30'), notes: 'Bring BP diary and sugar report' },
      { id: uid(), doctor: 'Dr. Sunitha Reddy', specialty: 'Eye check-up', place: 'LV Prasad Eye Institute', at: inDays(19, '16:00') },
    ],
    checkIns: [3, 4, 4, 3, 4, 5].map((f, i) => ({ id: uid(), at: Date.now() - (6 - i) * 86400000, feeling: f as 1 | 2 | 3 | 4 | 5, symptoms: i === 3 ? ['Tired'] : [] })),
    doseLog: [1, 2, 3, 4, 5, 6].flatMap(d => meds.flatMap(m => m.times.map(t => ({
      id: uid(), medId: m.id, date: addDays(today, -d), time: t, status: (d === 3 && t === '20:30' ? 'missed' : 'taken') as DoseLog['status'], at: Date.now() - d * 86400000,
    })))),
    water: { [today]: 3 },
    settings: { ...s.settings, emergencyMode: 'simulation', memoryConsent: true },
    memory: [{ id: uid(), at: Date.now(), text: 'Prefers to be reminded in a soft voice', source: 'user' }],
  }))
}

export function resetAll() {
  clearImages().catch(() => {}) // no IndexedDB in tests
  localStorage.removeItem(LS_KEY)
  native.saveBackup('{}')
  state = emptyState()
  listeners.forEach(l => l())
}
