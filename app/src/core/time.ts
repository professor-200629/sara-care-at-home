// Local date/time helpers. Sara works in the phone's local time (India).
const pad = (n: number) => String(n).padStart(2, '0')

export const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hhmm = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

export function atTime(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h, mi)
}

export function addDays(date: string, days: number): string {
  const d = atTime(date, '12:00')
  d.setDate(d.getDate() + days)
  return dateKey(d)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((atTime(b, '12:00').getTime() - atTime(a, '12:00').getTime()) / 86400000)
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function spokenTime(time: string, lang: 'en' | 'te'): string {
  const [h, m] = time.split(':').map(Number)
  if (lang === 'te') {
    const part = h < 12 ? 'ఉదయం' : h < 16 ? 'మధ్యాహ్నం' : h < 19 ? 'సాయంత్రం' : 'రాత్రి'
    const h12 = h % 12 || 12
    return `${part} ${h12}${m ? `:${pad(m)}` : ''} గంటలకు`
  }
  const h12 = h % 12 || 12
  return `${h12}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`
}

/** For a heading or a list: "రాత్రి 8:30", without the "at" of a sentence. */
export const shortTime = (time: string, lang: 'en' | 'te') => spokenTime(time, lang).replace(' గంటలకు', '')

/** The day and hour as a heading: "6:30 PM", "Tomorrow, 9 AM", "Saturday, 10 AM", "24 December, 10 AM". */
export function whenTitle(at: Date, lang: 'en' | 'te', now = new Date()): string {
  const diff = daysBetween(dateKey(now), dateKey(at)), time = shortTime(hhmm(at), lang)
  if (diff === 0) return time
  const day = diff === 1 ? (lang === 'te' ? 'రేపు' : 'Tomorrow') : at.toLocaleDateString(lang === 'te' ? 'te-IN' : 'en-IN', diff < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' })
  return `${day}, ${time}`
}

export function partOfDay(d = new Date()): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = d.getHours()
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 17) return 'afternoon'
  if (h >= 17 && h < 22) return 'evening'
  return 'night'
}

export function isNightHours(d = new Date()) {
  const h = d.getHours()
  return h >= 22 || h < 6
}

export function friendlyDate(iso: string, lang: 'en' | 'te', now = new Date()): string {
  const d = new Date(iso)
  const diff = daysBetween(dateKey(now), dateKey(d))
  const time = spokenTime(hhmm(d), lang)
  if (lang === 'te') {
    if (diff === 0) return `ఈరోజు ${time}`
    if (diff === 1) return `రేపు ${time}`
    return `${d.toLocaleDateString('te-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, ${time}`
  }
  if (diff === 0) return `Today, ${time}`
  if (diff === 1) return `Tomorrow, ${time}`
  return `${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`
}
