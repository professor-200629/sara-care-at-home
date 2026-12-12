// One health topic Sara can explain without the internet. The texts are in data/*.json.
export interface Topic {
  id: string
  /** What people say. Parts joined by " + " must all be in the sentence; a word ending in * matches any ending. */
  keys: string[]
  /** What Sara says: what it usually is, what helps at home, when to see a doctor. No doses, no diagnosis. */
  en: string
  te: string
  /** See a doctor when it has lasted this many days. 0: Sara does not ask how long (advice, or "see a doctor anyway"). */
  days: number
}
