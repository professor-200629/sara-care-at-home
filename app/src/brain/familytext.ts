// "Tell my son if I miss my medicine": Sara opens the page with the switch. She never switches it on by voice:
// the person first sees who gets the text and its exact words (screens/Missed.tsx).
import type { BrainInput, BrainReply, Lang } from '../core/types'
import { textGoesTo } from '../core/missed'
import { contactsNamed } from './facts'
import { normalize, pick } from './text'

const MEDICINE = /\b(?:medicines?|medication|tablets?|pills?|doses?|meds|mandu|mandulu|goli|tabletu)\b|మందు|మాత్ర|ట్యాబ్లెట్|టాబ్లెట్|గోళి/
// "If I miss it", said of the speaker: "my son missed his medicine" is another matter.
const IF_MISSED = /\b(?:if|when|whenever|in case|every ?time|any ?time)\s+i\s+(?:\w+\s+){0,2}?(?:miss|missed|forget|forgot|skip|skipped|don'?t|do not|didn'?t|did not|haven'?t|have not)\b|మర్చిపోతే|మరిచిపోతే|మరచిపోతే|(?:వేసుకో|తీసుకో)(?:క ?పోతే|కుంటే)|మిస్\s?(?:అయితే|చేస్తే)|\b(?:mar[ai]?chi\s?poth?e|(?:vesuko|v[ae]suko|teesuko|tisuko)(?:ka\s?poth?e|kunte)|miss\s?(?:a[iy]+i?th?e|chesth?e))\b/
// English: whom the telling is for stands right behind it. "Tell me if I miss my medicine" is for the speaker.
const TELL = /\b(?:tell|text|message|sms|msg|inform|alert|notify|warn|remind|call|phone|let|update)\s+(.{2,40}?)(?=\s+(?:if|when|whenever|in case|that|know|about|every ?time|any ?time)\b|[,.?!]|$)|\b(?:want|like|need)\s+(.{2,30}?)\s+to (?:know|hear|be told|get)\b|(\bmy \w+|\w+) should (?:know|hear|be told|get)\b/g
const TELL_TE = /చెప్పు|చెప్పండి|చెప్పాలి|చెప్పగలవా|చెప్తావా|తెలియజె?ేయ|పంపు|పంపండి|పంపించు|మెసేజ్\s?(?:పెట్టు|పెట్టండి|చెయ్యి|చేయి|చేయండి|చెయ్యండి)|\b(?:message (?:che[iy]+|cheyandi|pettu|pettandi)|cheppu|cheppandi|chepp?ali|pampu|pampandi|pampinchu|teliyacheyi)\b/
const ASKS_TE = /ఏం|ఏమి|ఏమవు|ఎలా|\b(?:em|emi|emavuthundi|ela)\b/ // "what should I do": a question, not a wish
const NOT = /\b(?:don'?t|do not|never|stop|no longer)\s+(?:tell|text|messag|inform|alert|notify|warn|call)(?:e|ing)?\b|(?:చెప్ప|పంప)(?:కు|కండి|ొద్దు|వద్దు|నవసరం)|\b(?:chepp?a|pampa)(?:ku|kandi|vaddu|vaddhu)\b|\b(?:chepp?|pamp)oddu\b/
const FAMILY = /\b(?:son|daughter|wife|husband|mother|father|mom|mum|dad|amma|nanna|brother|sister|family|children|kids|parents?|neighbou?r|guardian|caretaker|room ?mate|someone|somebody|abbayi\w*|ammayi\w*|koduku\w*|kuthuru\w*|bharya\w*|bhartha\w*|kutumbam\w*)\b|అబ్బాయి|కొడుకు|అమ్మాయి|కూతురు|కూతురి|భార్య|భర్త|అమ్మకి|అమ్మకు|నాన్న|అన్నకి|తమ్ముడి|అక్కకి|చెల్లి|కుటుంబ|ఇంట్లో|పొరుగు/

/** Asked for a text to the family about a medicine that is not confirmed, or null. */
export function familyText({ utterance: u, state: s }: BrainInput, lang: Lang): BrainReply | null {
  const t = normalize(u)
  if (!MEDICINE.test(t) || !IF_MISSED.test(t)) return null
  const say = (text: string, open = true): BrainReply =>
    ({ text, lang, source: 'rules', listenAgain: false, actions: open ? [{ type: 'navigate', to: 'family', params: { missed: '1' } }] : [] })
  const now = textGoesTo(s)
  if (NOT.test(t)) {
    return now ? say(pick(lang, `It is on for ${now.name} now. I've opened the page: please switch it off there.`, `అది ఇప్పుడు ${now.name} కోసం ఆన్‌లో ఉంది. ఆ పేజీ తెరిచాను: అక్కడ ఆఫ్ చేయండి.`))
      : say(pick(lang, 'It is off: no text is sent to anyone when you miss a medicine.', 'అది ఆఫ్‌లో ఉంది: మందు మిస్ అయినా ఎవరికీ మెసేజ్ వెళ్ళదు.'), false)
  }
  if (TELL_TE.test(t) && ASKS_TE.test(t)) return null
  const part = TELL_TE.test(t) ? t : [...t.matchAll(TELL)].map(m => m[1] ?? m[2] ?? m[3]).filter(x => !/^me\b/.test(x)).join(' ')
  if (!part) return null
  const named = contactsNamed(s, TELL_TE.test(t) ? u : part, part).filter(c => c.role === 'family' || c.role === 'neighbour')
  if (!named.length && !FAMILY.test(part)) return null

  if (!s.medicines.some(m => m.active)) {
    return say(pick(lang, 'You have no medicine saved with me yet. Save it first, then I can do that.', 'మీ మందులు ఇంకా నా దగ్గర సేవ్ చేయలేదు. ముందు మందు సేవ్ చేయండి, తర్వాత ఇది చేయగలను.'), false)
  }
  if (now && (!named.length || named.some(c => c.id === now.id))) {
    return say(pick(lang, `That is already switched on for ${now.name}. I've opened the page for you.`, `${now.name} కోసం అది ఇప్పటికే ఆన్‌లో ఉంది. ఆ పేజీ తెరిచాను.`))
  }
  const name = named[0]?.name
  return say(pick(lang,
    `I can send ${name ?? 'one person you choose'} one text when you have not confirmed a medicine after two reminders. I've opened the page: please read it and switch it on there.`,
    `రెండుసార్లు గుర్తు చేసినా మీరు మందు వేసుకున్నట్టు చెప్పకపోతే, ${name ?? 'మీరు ఎంచుకున్న ఒకరి'}కి ఒక మెసేజ్ పంపగలను. ఆ పేజీ తెరిచాను: అక్కడ చదివి, ఆన్ చేయండి.`))
}
