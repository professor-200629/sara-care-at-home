// What a sentence is about when its words are new to Sara ("my parting is getting wider" = hair fall). The keys only know the
// words written in them; this compares the sentence with everything written about each topic (keys, texts and say.json: how people
// put it, English and Telugu alike, by sound) and says how close it is. Learned on the device, in idle moments; no internet.
import { normalize, sounds } from '../text'
import SAY from './say.json'
import type { Topic } from './topic'
import URGENT from './urgent.json'

const said = SAY as Record<string, { name: string[]; say: string[] }>
/** "a headache", "తలనొప్పి": how Sara names a topic when she asks whether it is meant. */
export const nameOf = (id: string, te: boolean): string => said[id].name[te ? 1 : 0]

const bySound = new Map<string, string>()
/** One word as it sounds, so Telugu typed in English letters meets Telugu script. */
export function heardWord(w: string): string {
  let s = bySound.get(w)
  if (s === undefined) bySound.set(w, (s = sounds(w).replace(/([kgjb])h/g, '$1').replace(/m(?=[kgjtdnsrlh])/g, 'n').replace(/(.)\1+/g, '$1')))
  return s
}

// Whose trouble it is, and fear, belong to every trouble: in say.json they stand with only one or two.
const COMMON = new Set('amma ammaki ammaku nanna naanna nannaki naannaki nannagariki ammagariki mother father mom dad husband wife brother sister friend bharya bharta bharyaki bhartaki akka anna chelli tammudu maa mana garu gariki scared scary afraid fear feel feeling feels bhayam bhayanga భయం భయంగా i me my the a an is am are was to in on of and for it at be can what do how should have has had with from this that so but not no or if you we he she they his her after before when only like also very much please sara naaku naku undi undhi vastundi vasthundi chala chaala unnayi emi emo em ela ki lo ga ni naa edo laga strange weird something'.split(' ').map(heardWord))
const byWord = new Map<string, string[]>() // the same words come again and again: half the time of the lesson
/** A word, and its pieces of 3 to 5 letters: "paining", "pains" and "painful" share most of them. */
function pieces(text: string): string[] {
  const out: string[] = []
  for (const raw of normalize(text).split(/[\s.?!,;:"()*+/%0-9-]+/)) {
    let own = byWord.get(raw)
    if (!own) {
      byWord.set(raw, (own = []))
      const w = heardWord(raw)
      if (w && !COMMON.has(w)) {
        own.push(`=${w}`)
        for (let n = 3; n <= 5; n++) for (let i = 0; i + n <= w.length + 2; i++) own.push(`^${w}$`.slice(i, i + n))
      }
    }
    for (const p of own) out.push(p)
  }
  return out
}

/** Piece → [topic number, weight, topic number, weight, ...]. */
const where = new Map<string, number[]>()
const ids: string[] = []
let length: number[] = []

/** Sentences of people in an emergency, calm ones, and talk that is not about health, each by itself: piece → numbers of the sentences it is in. */
type Sort = 'urgent' | 'calm' | 'other'
const inSentence = new Map<string, number[]>()
const sorts: Sort[] = []
function keep(found: string[], sort: Sort): void {
  const n = sorts.push(sort) - 1
  for (const p of new Set(found)) {
    const list = inSentence.get(p)
    if (list) list.push(n)
    else inSentence.set(p, [n])
  }
}

/** Learns every topic, a few sentences per step, so that the screen never waits. `other` (small talk, crops, prices) is learned
 *  like a topic: that is how Sara can tell that something is not about health. */
export function* learning(topics: Topic[]): Generator<void> {
  for (const topic of [...topics, undefined]) {
    const count = new Map<string, number>()
    const id = topic?.id ?? 'other'
    const add = (text: string, times: number) => {
      const found = pieces(text)
      for (const p of found) count.set(p, (count.get(p) ?? 0) + times)
      if (times === 3) keep(found, topic ? 'calm' : 'other') // what people say, as opposed to keys and texts
    }
    const short: [string, number][] = [...(topic?.keys ?? []).map((k): [string, number] => [k, 1]), ...said[id].say.map((x): [string, number] => [x, 3])]
    for (let i = 0; i < short.length; i++) {
      add(...short[i])
      if (i % 8 === 7) yield
    }
    for (const text of topic ? [topic.en, topic.te] : []) for (const sentence of text.split('. ')) { add(sentence, 1); yield }
    const n = ids.push(id) - 1
    for (const [p, c] of count) {
      const list = where.get(p)
      if (list) list.push(n, Math.log(1 + c))
      else where.set(p, [n, Math.log(1 + c)])
    }
    yield
  }
  for (const list of [URGENT.red, URGENT.calm]) {
    for (let i = 0; i < list.length; i++) {
      keep(pieces(list[i]), list === URGENT.red ? 'urgent' : 'calm')
      if (i % 8 === 7) yield
    }
  }
}

const rare = (p: string) => { const list = where.get(p); return list ? Math.log((ids.length + 1) / (list.length / 2 + 0.3)) : 3 } // 3: a word Sara never met counts against the guess

/** Every topic by closeness (0 to 1), the closest first. Only after `learning` is done. */
export function closest(text: string): { id: string; near: number }[] {
  if (!length.length) {
    length = ids.map(() => 0)
    for (const [p, list] of where) for (let i = 0, r = rare(p); i < list.length; i += 2) length[list[i]] += (list[i + 1] * r) ** 2
    length = length.map(Math.sqrt)
  }
  const score = ids.map(() => 0)
  let own = 0
  for (const p of pieces(text)) {
    const r = rare(p)
    own += r * r
    const list = where.get(p)
    if (list) for (let i = 0; i < list.length; i += 2) score[list[i]] += r * r * list[i + 1]
  }
  return ids.map((id, i) => ({ id, near: own ? score[i] / (length[i] * Math.sqrt(own)) : 0 })).sort((a, b) => b.near - a.near)
}

let sentenceLength: number[] = []
let last: { text: string; near: Record<Sort, number> } | undefined
/** How close the closest single sentence of each sort is (0 to 1). Only after `learning` is done. */
function nearest(text: string): Record<Sort, number> {
  if (last?.text === text) return last.near
  const weight = (p: string) => Math.log((sorts.length + 1) / ((inSentence.get(p)?.length ?? 0) + 0.5)) ** 2
  if (!sentenceLength.length) {
    sentenceLength = sorts.map(() => 0)
    for (const [p, list] of inSentence) for (const n of list) sentenceLength[n] += weight(p)
  }
  const shared = sorts.map(() => 0)
  let own = 0
  for (const p of new Set(pieces(text))) {
    const w = weight(p)
    own += w
    for (const n of inSentence.get(p) ?? []) shared[n] += w
  }
  const near = { urgent: 0, calm: 0, other: 0 }
  shared.forEach((v, n) => { near[sorts[n]] = Math.max(near[sorts[n]], v / Math.sqrt(sentenceLength[n] * own || 1)) })
  last = { text, near }
  return near
}

/** The second net for emergencies, under the fixed rules of emergency.ts: is the closest sentence Sara knows one of somebody in danger?
 *  It is too loose to start the emergency screen (1 calm sentence in 15 looks urgent to it, and it finds a third of what the rules
 *  miss; measured 10 Dec 2026), so it only puts a line about 112 before the answer. */
export function soundsUrgent(text: string): boolean {
  if (text.trim().split(/\s+/).length < 3) return false
  const { urgent, calm, other } = nearest(text)
  return urgent > 0.2 && urgent > Math.max(calm, other)
}

/** "Order a pizza", "I passed my exam": the closest sentence is one that is not about health, so Sara makes no guess. */
export function everyday(text: string): boolean {
  const { urgent, calm, other } = nearest(text)
  return other >= Math.max(urgent, calm)
}
