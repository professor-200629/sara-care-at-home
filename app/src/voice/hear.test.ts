// Two recognizers hear every sentence of a talk. heard.json is what they wrote on Balu's phone (11 Dec 2026): [sentence, English: best first, Telugu].
// E = said in English, T = in Telugu, M = mixed; W = with her name, N = a short answer. E and T 11 to 14 and M06 are emergencies.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { detectEmergency } from '../brain'
import { afterWake } from '../brain/text'
import { better, ears, type Sentence } from './hear'
import heard from './heard.json'

const all = heard as [string, string[], string][]
const english = (id: string) => /^(E|W0[56]|N0[1-6])/.test(id)
it.each(all.filter(([id]) => !/^W0[125]/.test(id)))('%s: the recognizer of the right language is believed, whatever the talk was in', (id, en, te) => {
  for (const talk of ['en', 'te'] as const) expect(better(en[0], te, talk)).toBe(english(id) ? 'en' : 'te')
})
it('her name is heard in English, whoever calls her', () => {
  for (const [id, en] of all) expect([id, afterWake(en[0]) !== null]).toEqual([id, /^W0[1-6]/.test(id)])
})
it('one word that could be both goes with the talk', () => {
  expect([better('Ravi', 'రవి', 'en'), better('Ravi', 'రవి', 'te')]).toEqual(['en', 'te'])
  expect([better('newta', '150', 'en'), better('150', '10050', 'te')]).toEqual(['te', 'en']) // "నూట యాభై", "one hundred and fifty"
})

let got: Sentence[], shown: string[], taken: number, talk: 'en' | 'te', e: ReturnType<typeof ears>
beforeEach(() => {
  vi.useFakeTimers(); vi.stubGlobal('window', globalThis)
  got = []; shown = []; taken = 0; talk = 'en'
  e = ears(() => talk, (t) => shown.push(t), (s) => got.push(s), () => { taken++ })
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
const en = (text: string) => e.hear({ state: 'partial', lang: 'en', text })
const enEnd = (text: string, others: string[] = []) => e.hear({ state: 'segment', lang: 'en', text, others })
const te = (text: string, n = 1, done = false) => e.hear({ state: 'partial', lang: 'te', text, n, done })

it('plain English is taken after a breath', () => {
  en('what time'); te('వాట్ టైం'); enEnd('what time is it now')
  vi.advanceTimersByTime(500)
  expect(got.map((s) => [s.text, s.lang])).toEqual([['what time is it now', 'en']])
  expect([shown, taken]).toEqual([['what time', 'what time', 'what time is it now'], 1])
})
it('Telugu comes later than the end of the sentence: she waits for its last word', () => {
  en('time'); te('ఇప్పుడు'); enEnd('time'); vi.advanceTimersByTime(600)
  te('ఇప్పుడు టైం'); vi.advanceTimersByTime(630); te('ఇప్పుడు టైం ఎంత')
  expect(got).toEqual([])
  vi.advanceTimersByTime(700)
  expect(got.map((s) => [s.text, s.lang])).toEqual([['ఇప్పుడు టైం ఎంత', 'te']])
  expect(shown.at(-1)).toBe('ఇప్పుడు టైం ఎంత')
})
it('the Telugu recognizer says that it is complete: no more waiting', () => {
  te('ఇప్పుడు టైం'); enEnd('time'); te('ఇప్పుడు టైం ఎంత'); te('ఇప్పుడు టైం ఎంత', 1, true); vi.advanceTimersByTime(0)
  expect(got.map((s) => [s.text, s.lang])).toEqual([['ఇప్పుడు టైం ఎంత', 'te']])
  te('సరే', 2, true); vi.advanceTimersByTime(300); expect(got).toHaveLength(1) // …but English may still be hearing him
  enEnd(''); vi.advanceTimersByTime(0)
  expect(got.map((s) => s.text)).toEqual(['ఇప్పుడు టైం ఎంత', 'సరే'])
})
it('complete, and then he goes on: the whole sentence counts', () => {
  te('నాకు తలనొప్పిగా ఉంది', 1, true); en('ninnati'); enEnd('ninnati Nunchi'); vi.advanceTimersByTime(100); expect(got).toEqual([])
  te('నాకు తలనొప్పిగా ఉంది నిన్నటి నుంచి', 1, true); vi.advanceTimersByTime(0)
  expect(got.map((s) => s.text)).toEqual(['నాకు తలనొప్పిగా ఉంది నిన్నటి నుంచి'])
})
it('late Telugu words of a sentence that is taken do not start a new one', () => {
  te('వాట్'); enEnd('what is my next medicine'); vi.advanceTimersByTime(500); te('వాట్ ఇస్ మై'); vi.advanceTimersByTime(5000)
  expect(got).toHaveLength(1)
  te('నా మందు ఏమిటి', 2); enEnd(''); vi.advanceTimersByTime(700)
  expect(got.map((s) => s.lang)).toEqual(['en', 'te'])
})
it('a breath in the middle: the sentence goes on', () => {
  enEnd('I have a headache'); vi.advanceTimersByTime(400); en('since'); vi.advanceTimersByTime(3000); enEnd('since this morning'); vi.advanceTimersByTime(500)
  expect(got.map((s) => s.text)).toEqual(['I have a headache since this morning'])
})
it('one word does not change the language of the talk', () => {
  talk = 'te'; te('ఎస్'); enEnd('yes'); vi.advanceTimersByTime(700)
  expect(got.map((s) => [s.text, s.lang])).toEqual([['yes', 'te']])
})
it('a noise is no sentence', () => {
  enEnd(''); te('హాయ్'); vi.advanceTimersByTime(5000)
  expect(got.map((s) => s.text)).toEqual([''])
  expect(shown).toEqual([])
})
it('a slow line: she waits longer for Telugu when English understood nothing', () => {
  enEnd('na Kuchh jwalam'); vi.advanceTimersByTime(2000); te('నాకు జ్వరం వచ్చింది'); vi.advanceTimersByTime(700)
  expect(got.map((s) => s.text)).toEqual(['నాకు జ్వరం వచ్చింది'])
})
it('no internet: English goes on without waiting', () => {
  e.deaf(); enEnd('headache'); vi.advanceTimersByTime(500)
  expect(got.map((s) => s.text)).toEqual(['headache'])
})
it('English never closes the sentence: Telugu alone is enough', () => {
  te('నాకు ఊపిరి ఆడటం లేదు'); vi.advanceTimersByTime(1500)
  expect(got.map((s) => s.text)).toEqual(['నాకు ఊపిరి ఆడటం లేదు'])
})
it('every emergency of the 108 reaches the emergency check, in either language, and no calm sentence becomes one', () => {
  for (const [id, alts, telugu] of all) for (const t of ['en', 'te'] as const) {
    talk = t; got = []; e.reset()
    te(telugu, 1000 + taken); enEnd(alts[0], alts); vi.advanceTimersByTime(2500)
    const red = [got[0].text, ...got[0].others].some((x) => detectEmergency(x).level === 'red')
    expect([id, t, red]).toEqual([id, t, /^[ET]1[1-4]|^M06/.test(id)])
  }
})
