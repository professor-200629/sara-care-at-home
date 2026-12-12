// UI words in English and Telugu. Telugu is a first draft: needs review by a native speaker before launch.
import { useStore } from './store'
import type { Lang } from './types'

const en = {
  greet_morning: 'Good morning', greet_afternoon: 'Good afternoon', greet_evening: 'Good evening', greet_night: 'Hello',
  talk_to_sara: 'Talk to Sara', talk: 'Talk', stop: 'Stop', type: 'Type', earlier: 'Earlier',
  offline: 'No internet. The important things still work.', ai_off: 'AI is off',
  now: 'Now', all_done: 'All medicines done for today',
  no_meds: 'No medicines yet', add_plan_hint: 'Tell Sara what the doctor said, or take a photo of the prescription.',
  took_it: 'I took it', taken: 'Taken', skip: 'Skip', undo: 'Undo', due_now: 'Due now', late: 'Late', missed: 'Missed', upcoming: 'Later', skipped: 'Skipped',
  treatment: 'Treatment plan', reminders: 'Reminders', appointments: 'Reminders and visits', checkin: 'How are you?', nutrition: 'Food and water',
  records: 'Reports', family: 'Family', night_guide: 'Night Guide', emergency: 'Emergency', settings: 'Settings', profile: 'My health',
  home: 'Home', me: 'Me', medicines: 'Medicines',
  no_appt: 'No visits coming up',
  water_today: 'Water today', glasses: 'glasses', add_glass: 'Add a glass',
  listening: 'Listening', thinking: 'Thinking', speaking: 'Sara is speaking', tap_to_talk: 'Tap “Talk” and speak',
  hey_sara: 'Say “Hey Sara”',
  send: 'Send',
  sim_badge: 'Simulation: nobody is really called',
  back: 'Back', save: 'Save', cancel: 'Cancel', confirm: 'Confirm', edit: 'Edit', delete: 'Delete', add: 'Add', done: 'Done', close: 'Close',
}
type Key = keyof typeof en

const te: Record<Key, string> = {
  greet_morning: 'శుభోదయం', greet_afternoon: 'నమస్కారం', greet_evening: 'శుభ సాయంత్రం', greet_night: 'నమస్కారం',
  talk_to_sara: 'సారాతో మాట్లాడండి', talk: 'మాట్లాడండి', stop: 'ఆపండి', type: 'టైప్', earlier: 'పాతవి',
  offline: 'ఇంటర్నెట్ లేదు. ముఖ్యమైనవి పనిచేస్తాయి.', ai_off: 'AI ఆఫ్‌లో ఉంది',
  now: 'ఇప్పుడు', all_done: 'ఈరోజు మందులన్నీ పూర్తయ్యాయి',
  no_meds: 'ఇంకా మందులు లేవు', add_plan_hint: 'డాక్టర్ చెప్పింది సారాకు చెప్పండి, లేదా ప్రిస్క్రిప్షన్ ఫోటో తీయండి.',
  took_it: 'వేసుకున్నాను', taken: 'వేసుకున్నారు', skip: 'వదిలేయి', undo: 'రద్దు', due_now: 'ఇప్పుడు', late: 'ఆలస్యం', missed: 'మిస్ అయింది', upcoming: 'తర్వాత', skipped: 'వదిలేశారు',
  treatment: 'చికిత్స ప్లాన్', reminders: 'రిమైండర్లు', appointments: 'రిమైండర్లు, విజిట్లు', checkin: 'ఎలా ఉన్నారు?', nutrition: 'ఆహారం, నీళ్లు',
  records: 'రిపోర్టులు', family: 'కుటుంబం', night_guide: 'నైట్ గైడ్', emergency: 'అత్యవసరం', settings: 'సెట్టింగ్స్', profile: 'నా ఆరోగ్యం',
  home: 'హోమ్', me: 'నేను', medicines: 'మందులు',
  no_appt: 'రాబోయే విజిట్లు లేవు',
  water_today: 'ఈరోజు నీళ్లు', glasses: 'గ్లాసులు', add_glass: 'ఒక గ్లాసు జోడించు',
  listening: 'వింటున్నాను', thinking: 'ఆలోచిస్తున్నాను', speaking: 'సారా మాట్లాడుతోంది', tap_to_talk: '“మాట్లాడండి” నొక్కండి',
  hey_sara: '“హే సారా” అనండి',
  send: 'పంపండి',
  sim_badge: 'సిమ్యులేషన్: నిజంగా ఎవరికీ కాల్ వెళ్ళదు',
  back: 'వెనక్కి', save: 'సేవ్', cancel: 'రద్దు', confirm: 'నిర్ధారించు', edit: 'మార్చు', delete: 'తొలగించు', add: 'జోడించు', done: 'పూర్తి', close: 'మూసివేయి',
}

const dict: Record<Lang, Record<Key, string>> = { en, te }

export function useLang(): Lang {
  return useStore(s => s.profile.language)
}

/** t('taken') in the current language. Pass a pair for one-off text: tx('Hello', 'నమస్కారం'). */
export function useT() {
  const lang = useLang()
  const t = (k: Key) => dict[lang][k]
  const tx = (enText: string, teText: string) => (lang === 'te' ? teText : enText)
  return { t, tx, lang }
}
