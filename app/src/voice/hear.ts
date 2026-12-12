// Two languages in one talk. A recognizer hears one language only, so in a talk two of them get the same sound (Stt.java):
// English works on the phone itself and is the first to say that a sentence is complete; Telugu needs the internet and says so about
// 0.5 s later, or never. Here one sentence in one language comes out of the two. Measured on the A36: work/voice/NOTES.md.
import type { Lang } from '../core/types'

// Small words that stand in nearly every English sentence. What the English recognizer makes of Telugu ("na tarvat Mandu") has none.
const EN = new Set(("i i'm i've i'll i'd me my mine myself you your you're we our they them their he she his her it it's its is isn't am are aren't was were be been the a an this that these those " +
  "what what's when where who why how which can can't cannot could will won't would should shall do don't does doesn't did didn't have haven't has hasn't had not no yes yeah okay ok and or but if so because " +
  'of to from for with in on at by about after before since please help hello hi bye thanks thank stop speak talk tell call remind take took give show feel feeling').split(' '))
// A whole answer in one word. In a longer sentence these say nothing: "naaku stomach pain vastundi".
const ANSWERS = new Set(('headache pain today yesterday tomorrow morning evening night daily day days week weeks month months hour hours left right side both one two three four five head back chest stomach knee leg arm hand neck throat ear eye tooth fever cough cold').split(' '))
// The same for Telugu: its small words, and the endings of its verbs and cases. English in Telugu letters ("ఐ హావ్ చెస్ట్ పెయిన్") has none.
const TE = /^(?:నా|నాకు|నన్ను|నేను|మా|మాకు|మేము|మన|మనం|నీ|నీకు|నువ్వు|మీకు|మీరు|అది|ఇది|ఈ|ఆ|ఇప్పుడు|ఎప్పుడు|అప్పుడు|ఏం|ఏమి|ఏమిటి|ఏంటి|ఎంత|ఎన్ని|ఎలా|ఎందుకు|ఎవరు|ఎక్కడ|ఇక్కడ|ఒక|చాలా|చాలు|కొంచెం|ఇంకా|ఇక|కూడా|సరే|అవును|కాదు|వద్దు|లేదు|కావాలి|అమ్మ|నాన్న|ఈరోజు|రేపు|నిన్న|రోజు|రోజూ|ఉదయం|రాత్రి|సాయంత్రం|జ్వరం|మందు|దగ్గు|జలుబు|తల|కడుపు|కాలు|చెయ్యి|ఎడమ|కుడి|వైపు|రోజులు|రోజుల|వారం|నెల|చెప్పు|ఆపు|ఊపిరి|కానీ|అని|అంటే)$|.(?:ంది|ందా|న్నాయి|న్నాయా|న్నాను|న్నారు|న్నాడు|న్నావు|లేదు|లేను|లేరు|లేక|ాలి|ాలా|ండి|ాను|ారు|ాడు|ాయి|తున్న|లో|కి|కు|తో|గా|నుంచి|నుండి|మీద|నొప్పి|ద్దు|ద్దా|టం|డం)$/
const words = (t: string) => t.toLowerCase().split(/[\s,.!?;:|]+/).filter(Boolean)
const share = (t: string, known: (w: string) => boolean) => { const w = words(t); return w.length ? w.filter(known).length / w.length : 0 }
const english = (t: string) => (ANSWERS.has(t.toLowerCase()) ? 1 : share(t, (w) => EN.has(w)))
const telugu = (t: string) => share(t, (w) => w !== 'హలో' && TE.test(w))

/** What the Telugu recognizer writes for a noise or a piece of English: "హాయ్", "ఐ". Telugu words end in a vowel. */
const noise = (t: string) => words(t).every((w) => /్$|^.$/.test(w))

/** Which of the two heard him right. `talk`: the language of the talk so far, it decides when both could be. */
export function better(en: string, te: string, talk: Lang): Lang {
  const e = english(en), t = telugu(te) >= 0.25 ? telugu(te) : 0
  if (t || e) return t > e || (t === e && talk === 'te') ? 'te' : 'en'
  if (!en || !te) return en ? 'en' : 'te'
  return /\d/.test(en) ? 'en' : /\d/.test(te) ? 'te' : talk // "150": the Telugu one writes 10050. "నూట యాభై": it writes 150, the English one a noise
}

export interface Sentence { text: string; lang: Lang; others: string[] } // others: what else it could have been, for the emergency check only
type Words = { state: 'partial' | 'segment'; text: string; lang?: Lang; n?: number; done?: boolean; others?: string[] }

const BREATH = 500 // a short stop in the middle of a sentence: English closes it after 0.45 s already
const LAG = 700 // Telugu words came up to 0.63 s after English had closed the sentence (if it does not say itself that it is complete)
const SLOW = 2500 // English understood nothing and Telugu has not answered yet: a slow line
const ALONE = 1500 // Telugu words, and English never closes the sentence

/**
 * Takes the words of both recognizers and gives back sentences. `partial`: what he has said so far. `next`: the sentence is taken,
 * Telugu must start afresh. `talk`: the language of the talk so far.
 */
export function ears(talk: () => Lang, partial: (text: string) => void, sentence: (s: Sentence) => void, next: () => void) {
  let en = '', live = '', others: string[] = [], te = ''
  let closed = false // English has closed the sentence
  let done = false // …and Telugu: by then he has been silent for about 0.9 s, as long as after BREATH
  let deaf = false // no Telugu: no internet
  let seen = 0, taken = 0 // the sentences are counted: Telugu words of one that is already taken are late
  let timer = 0
  const join = (a: string, b: string) => `${a} ${b}`.trim()

  const reset = () => { window.clearTimeout(timer); en = live = te = ''; others = []; closed = done = false; taken = seen }
  const take = () => {
    const heard = better(en, te, talk())
    const text = heard === 'en' ? en : noise(te) ? '' : te
    const lang = heard === 'en' && words(en).length < 2 ? talk() : heard // "yes", "150": one word does not change the language
    const s: Sentence = { text, lang, others: [...others, te].filter((x) => x && x !== text) }
    reset()
    next()
    sentence(s)
  }
  const settle = (ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(take, ms) }

  return {
    reset() { reset(); deaf = false },
    deaf() { deaf = true; if (closed) settle(BREATH) },
    hear(e: Words) {
      if (e.lang === 'te') {
        if ((e.n ?? 1) <= taken) return
        seen = e.n ?? 1; deaf = false
        if (e.text === te && !e.done) return
        te = e.text; done = !!e.done
        if (closed) settle(done ? 0 : LAG)
        else if (!noise(te)) settle(ALONE)
      } else if (e.state === 'partial') {
        live = e.text; closed = done = false // he goes on
        window.clearTimeout(timer)
      } else {
        en = join(en, e.text); live = ''; closed = true
        others.push(...(e.others ?? []))
        const plain = deaf || (!telugu(te) && english(en) >= 0.25 && (te || words(en).length > 2)) // it needs no waiting for Telugu
        settle(done ? 0 : plain ? BREATH : te || english(en) ? LAG : SLOW)
      }
      const so = join(en, live)
      if (so || !noise(te)) partial(better(so, te, talk()) === 'en' ? so : te)
    },
  }
}
