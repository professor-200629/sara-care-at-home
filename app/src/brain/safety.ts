// Last check on every sentence the AI writes, before Sara says it. Rules from CLAUDE.md and AuraHealth's bugs:
// - never claim an ambulance or anyone is coming (rule 3);
// - never "flat on his back" for an unresponsive person: recovery position, on their side (rule 6);
// - never tell anyone to start, stop, skip, double or change a medicine, or how much to take (rule 5),
//   but food and drink amounts stay ("less than 5 grams of salt a day" was wiped by AuraHealth's dose filter);
// - Sara is female: a masculine Telugu self-reference is corrected.
// It works sentence by sentence and can miss things; the system prompt carries the same rules.
import type { Lang } from '../core/types'
import { pick, plainSpoken, sentences } from './text'

const CLAIMS_HELP =
  /\b(ambulance|help|paramedics?|police|doctors?|someone|they|he|she)\b[^.!?]{0,30}\b(is|are|will be)\s+(on (its|their|the|his|her) way|coming|arriving|being sent|dispatched|here soon)\b|\bi(?:'ve| have)?\s+(called|phoned|alerted|contacted|informed|dispatched)\s+(112|108|an? ambulance|the ambulance|emergency services|the hospital|your (family|son|daughter|neighbou?r))\b|అంబులెన్స్\s*(వస్తోంది|వస్తుంది|వస్తున్నది|బయలుదేరింది|దారిలో)|సహాయం\s*వస్తోంది/i
const ON_BACK =
  /\bflat on (his|her|their|your|the) back\b|\b(lie|lay|place|put|keep|turn|roll)\s+(him|her|them|the person|yourself)?\s*(down\s+)?(flat\s+)?on\s+(his|her|their|your|the) back\b|\blay (him|her|them) (down )?flat\b|వెల్లకిలా/i
const DIRECTION =
  /\b(stop|stopping|skip|skipping|discontinue|halve|cut down on|cut back on|lower|reduce|increase|double|change|switch|come off|start|take (an? )?(extra|double|another|more))\b[^.!?]{0,30}\b(medicines?|medications?|tablets?|pills?|doses?|dosage|insulin|metformin|amlodipine|atorvastatin|paracetamol|aspirin|ibuprofen|antibiotics?|drugs?)\b/i
const AMOUNT = /\b(take|give|have|use|try)\s+(\d+(\.\d+)?|one|two|three|four|half|an extra|another)\s*((extra|more|additional|whole)\s+)?(mg|mcg|ml|units?|tablets?|pills?|capsules?|drops?|puffs?|doses?)\b/i
const DOSE_TE = /(మందు|మాత్ర|టాబ్లెట్|డోస్|ఇన్సులిన్)[^.!?]{0,25}(ఆపేయండి|ఆపండి|మానేయండి|పెంచండి|తగ్గించండి|రెట్టింపు చేయండి|ఎక్కువ వేసుకోండి)/
// Keeps "Don't stop your medicine without asking your doctor" and "Your doctor may change the dose".
const SAFE_FORM = /\b(don'?t|do not|never|not|without (asking|talking|checking)|before (asking|talking|checking)|unless your doctor|only your doctor|ask your doctor|check with your doctor|your doctor (may|might|can|could|will|decides))\b/i

const RECOVERY: [string, string] = [
  'If someone is not responding but is breathing, turn them on their side in the recovery position.',
  'ఎవరైనా స్పందించకపోయినా ఊపిరి తీసుకుంటుంటే, వారిని పక్కకు తిప్పి పడుకోబెట్టండి (రికవరీ పొజిషన్).',
]

/** The AI's words made safe to speak. Returns '' only when the AI said nothing. */
export function safeSpoken(raw: string, lang: Lang): string {
  const text = plainSpoken(raw).replace(/సహాయకుడిని/g, 'సహాయకురాలిని').replace(/సహాయకుడు/g, 'సహాయకురాలు')
  if (!text) return ''
  const out: string[] = []
  let dropped = false
  let recovery = false
  for (const s of sentences(text)) {
    if (CLAIMS_HELP.test(s)) { dropped = true; continue }
    if (ON_BACK.test(s)) { recovery = true; continue }
    if ((DIRECTION.test(s) || AMOUNT.test(s)) && !SAFE_FORM.test(s)) { dropped = true; continue }
    if (DOSE_TE.test(s)) { dropped = true; continue }
    out.push(s)
  }
  if (recovery) out.push(pick(lang, ...RECOVERY))
  if (!out.length && dropped) {
    return pick(lang, "I can't advise on that. Please ask your doctor or pharmacist, and call 112 if it's an emergency.",
      'దాని గురించి నేను సలహా ఇవ్వలేను. దయచేసి మీ డాక్టర్‌ని లేదా ఫార్మసిస్ట్‌ని అడగండి. అత్యవసరమైతే 112కి ఫోన్ చేయండి.')
  }
  return out.join(' ')
}
