// Sara's data model. Every screen, the brain and the Android shell agree on these shapes.
// Dates are local "YYYY-MM-DD", times are local "HH:MM" (24 h), instants are epoch milliseconds.

export type Lang = 'en' | 'te'

export interface Profile {
  name: string
  age?: number
  sex?: 'female' | 'male' | 'other'
  bloodGroup?: string
  conditions: string[]
  allergies: string[]
  address?: string // spoken to helpers in an emergency
  language: Lang
  onboarded: boolean
}

export type ContactRole = 'neighbour' | 'family' | 'doctor' | 'other'

export interface Contact {
  id: string
  name: string
  phone: string
  role: ContactRole
  relation?: string // "daughter", "son", "next door"
  missedDoseAlerts: boolean // who was marked for such texts before 11 Dec 2026: now only whom the page offers first. The switch is settings.missedTextTo
  shareUpdates: boolean // never did anything: on no screen any more, the value is kept
}

export type WithFood = 'before' | 'after' | 'with' | 'any'

export interface Medicine {
  id: string
  name: string
  strength?: string // "500 mg"
  dose: string // "1 tablet" — exactly as the doctor wrote it, never changed by Sara
  times: string[] // ["08:00", "20:00"]
  when?: string // the doctor's own words for the time, "morning", "1-0-1": the hours in `times` may be only Sara's suggestion for them
  withFood: WithFood
  instructions?: string
  startDate: string
  endDate?: string
  planId?: string
  active: boolean
  addedAt?: number // when it was saved: a dose before that moment was never hers to remind of
}

export type DoseStatus = 'taken' | 'skipped' | 'missed'

export interface DoseLog {
  id: string
  medId: string
  date: string
  time: string // the scheduled time this entry answers
  status: DoseStatus
  at: number
}

export interface TreatmentPlan {
  id: string
  title: string // "Blood pressure treatment"
  doctor?: string
  startDate: string
  endDate?: string
  precautions: string[]
  nutrition: string[]
  routines: string[]
  followUps: string[] // free text, appointments themselves live in `appointments`
  source: 'voice' | 'photo' | 'typed'
  confirmedAt: number
  notes?: string
}

export type Unsure = 'name' | 'strength' | 'dose' | 'times' | 'days' | 'daily' // daily: "every Sunday", "only for pain": a reminder for every day would be wrong

/** A plan read from speech or a photo, waiting for the person to confirm it. Nothing is saved until they do. */
export interface DraftPlan {
  title: string
  doctor?: string
  durationDays?: number
  // days: the medicine's own course when written ("× 15 days"); without it the medicine lasts as long as the plan
  // replaces: the person's answer about the same medicine in her list: its id = the new one takes its place, '' = both. Unanswered = not saved.
  // unsure: what could not be read for sure, or is only Sara's suggestion ('times'). Not saved before the person has settled each of them.
  medicines: (Omit<Medicine, 'id' | 'planId' | 'active' | 'startDate' | 'endDate' | 'addedAt'> & { days?: number; replaces?: string; unsure?: Unsure[] })[]
  precautions: string[]
  nutrition: string[]
  routines: string[]
  followUps: { text: string; at?: string /* ISO local date-time */ }[]
  unclear: string[] // anything the reader could not read for sure: shown to the person, never guessed
  notes?: string // the doctor's words as Sara heard them, one line each
}

export interface Appointment {
  id: string
  doctor: string
  specialty?: string
  place?: string
  at: string // ISO local date-time "2026-12-09T10:30"
  notes?: string
}

export interface CheckIn {
  id: string
  at: number
  feeling: 1 | 2 | 3 | 4 | 5 // 1 = very unwell, 5 = great
  symptoms: string[]
  note?: string
}

export type MealKind = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface MealLog {
  id: string
  at: number
  kind: MealKind
  text: string
}

export interface HealthRecord {
  id: string
  at: number
  kind: 'blood_test' | 'prescription' | 'scan' | 'discharge' | 'other'
  title: string
  imageKey?: string // IndexedDB key of a downscaled photo
  summary?: string // plain-language explanation
  items?: { name: string; value: string; range?: string /* as printed on the paper */; note: string; flag: 'normal' | 'high' | 'low' | 'unknown' }[]
  missing?: string // what stands on the paper and is not in `items`
  questions?: string[] // to ask the doctor
}

/** Something the person asked Sara to remind them of, in their own words. Never for taking a medicine from the list: that has its own times. */
export interface Reminder {
  id: string
  text: string // "drink water"; empty for a plain alarm
  at: string // local YYYY-MM-DDTHH:MM (with :SS after "in 10 minutes"): the first time, or the only one
  every?: 'day' | 'week' | number // a number: every so many hours, by day only
  alarm?: boolean // rings until Done is tapped; not set: see isAlarm in core/reminders.ts
}

/** A medicine that rang twice without an answer, and what became of the text to the family. The phone reports it. */
export interface MissedNote {
  id: string // the phone's name for this dose: "med:<medId>:<date>:<time>"
  medId: string
  date: string
  time: string
  rang: number[] // when it rang
  to?: string // whom the text was for; not set: no text
  text?: TextState
  back?: TextState // the second text: "has now confirmed"
}
/** handed = given to the phone, sent = the network took it, test = written to the log by a test build. Nobody here knows whether it arrived. */
export interface TextState { state: 'handed' | 'sent' | 'failed' | 'test'; at: number; reason?: string }

export interface MemoryFact {
  id: string
  at: number
  text: string
  source: 'user' | 'sara'
}

export interface ChatTurn {
  id: string
  at: number
  role: 'user' | 'sara'
  text: string
  lang: Lang
}

export interface Settings {
  aiEnabled: boolean
  memoryConsent: boolean // may Sara remember things from conversations
  emergencyMode: 'simulation' | 'real' // real = real calls and texts; simulation until the person switches
  nightGuideAuto: boolean // open Night Guide between 22:00 and 06:00
  textScale: 1 | 1.15 | 1.3
  waterGoal: number // glasses per day
  speechRate: number // 0.7 – 1.2
  handsFree: boolean // while Sara is open she listens for "Hey Sara"
  wakeClosed?: boolean // with handsFree: "Hey Sara" also while Sara is closed (Android, a service with the microphone). Not set = off
  missedTextTo?: string // the contact who gets one text when a medicine is not confirmed. Not set = off. Nothing to do with emergencyMode
  responderCode?: string // pairing code of an ambulance team's screen (pilot, Simulation only: emergency/responder.ts). Not set = off
}

export interface AppState {
  version: 1
  profile: Profile
  contacts: Contact[]
  emergencyOrder: string[] // contact ids: neighbour first, then family. 112 always comes before them.
  medicines: Medicine[]
  doseLog: DoseLog[]
  missed: MissedNote[]
  plans: TreatmentPlan[]
  appointments: Appointment[]
  reminders: Reminder[]
  checkIns: CheckIn[]
  water: Record<string, number> // date -> glasses
  meals: MealLog[]
  records: HealthRecord[]
  memory: MemoryFact[]
  chat: ChatTurn[]
  settings: Settings
}

// ---------------- Brain contract ----------------

export type Route =
  | 'home' | 'talk' | 'meds' | 'plan' | 'appointments' | 'checkin' | 'nutrition'
  | 'records' | 'family' | 'emergency' | 'night' | 'profile' | 'settings'

/** Things Sara's brain asks the app to do. The app performs them and owns all writes. */
export type Action =
  | { type: 'emergency.start'; reason: string }
  | { type: 'dose.mark'; medId: string; time: string; status: 'taken' | 'skipped'; date?: string } // date: a day gone by; without it, today
  | { type: 'appointment.add'; appointment: Omit<Appointment, 'id'> }
  | { type: 'appointment.update'; id: string; changes: Partial<Omit<Appointment, 'id'>> }
  | { type: 'appointment.cancel'; id: string }
  | { type: 'reminder.add'; reminder: Omit<Reminder, 'id'> }
  | { type: 'reminder.update'; id: string; changes: Partial<Omit<Reminder, 'id'>> }
  | { type: 'reminder.cancel'; id: string }
  | { type: 'checkin.add'; feeling: CheckIn['feeling']; symptoms: string[]; note?: string }
  | { type: 'water.add'; glasses: number }
  | { type: 'meal.add'; kind: MealKind; text: string }
  | { type: 'memory.add'; text: string } // only performed when settings.memoryConsent is on
  | { type: 'report.keep'; keep: boolean } // a paper read on the voice screen: what was read is saved (never the photo), or dropped
  | { type: 'photo.forget'; recordId?: string } // the photo of a saved report, or (without an id) of the reading that waits for Save
  | { type: 'contact.call'; contactId: string }
  | { type: 'helpline.call' } // opens the phone with 14416 filled in; the person presses Call. Only when they ask for it
  | { type: 'dial'; phone: string } // opens the phone with the number of a hospital she found; the person presses Call
  | { type: 'plan.propose'; plan: DraftPlan } // opens the confirm screen; never saves by itself
  | { type: 'navigate'; to: Route; params?: Record<string, string> }
  | { type: 'nightguide.start' }
  | { type: 'maps.open'; url: string } // a Google Maps link made by brain/places.ts, opened in the Maps app
  | { type: 'share'; text: string } // the phone's own share window: the person picks who gets it

export interface EmergencyCheck {
  level: 'red' | 'amber' | 'none' // red = start the emergency flow now, amber = urge a doctor/112 and offer help
  reason: string // short, plain, in the person's language: "chest pain with sweating"
  matched: string[] // the words that matched, for tests and the event log
}

export interface BrainReply {
  text: string // what Sara says (and shows). Short, warm, spoken-style.
  lang: Lang
  actions: Action[]
  source: 'emergency' | 'rules' | 'ai'
  listenAgain: boolean // true when Sara asked a question and expects an answer
  end?: boolean // the person said goodbye: Sara stops listening until she is called again
  notes?: string[] | null // what Sara is writing down while the doctor speaks; null: she has stopped writing. Left out: no change
  quiet?: boolean // nothing is spoken: she only listens on
  sources?: { title: string; url: string }[]
  talkIn?: Lang // the person asked for this language: the talk goes on in it
  slow?: boolean // "repeat that slowly": this one line is spoken slower
}

export interface BrainInput {
  utterance: string
  state: AppState
  history: ChatTurn[] // most recent last
  now: Date
  online: boolean
  aiKey: string | null
  notes?: string[] | null // not null: Sara is writing down what the doctor says
  askedAll?: boolean // …and she has just asked whether that was everything
  lang?: Lang // the person asked for this language ("speak English"): the answer comes in it, whatever they speak
  phone?: {
    locate(withinMs: number): Promise<{ lat: number; lon: number; accuracy: number } | { error: string }>
    address(lat: number, lon: number, lang: Lang): Promise<string | null>
    mapsKey: string | null // the person's own free Google Maps key, for star ratings
  }
}
