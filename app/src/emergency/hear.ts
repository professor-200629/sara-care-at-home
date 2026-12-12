// The "Hear Sara" link in the emergency text: one tap and the helper's phone reads Sara's message aloud (page: hear/index.html).
// All data rides in the URL fragment (#…), which a browser never sends to the server.
// Format: base64url of UTF-8 JSON with short keys: n name, r reason, t minutes since 1970, l lang, a lat, o lon (5 decimals),
// c accuracy in metres, p minutes when the position was taken, d address (about 80 characters).
// readHear here and readHear in hear/index.html must stay the same: hear.test.ts runs both on the same links.

export const HEAR_BASE = 'https://sara-hear.vercel.app/' // live since 12 Dec 2026 8:13 AM (Vercel project sara-hear, Balu's OK): a change to hear/index.html needs a new deploy

export interface HearData {
  name: string
  reason: string
  at: number /* ms, when help was asked */
  lang: 'en' | 'te'
  lat?: number
  lon?: number
  accuracy?: number /* metres */
  placeAt?: number /* ms, when the position was taken */
  address?: string
}

const minutes = (ms: number) => Math.round(ms / 60000)
const deg = (x: number) => Math.round(x * 1e5) / 1e5

/** About 80 characters, cut at a space or comma where there is one, so no half word is spoken. */
const cut = (s: string) => (s.length <= 80 ? s : s.slice(0, 80).replace(/[\s,]+[^\s,]*$/, ''))

export function hearLink(d: HearData): string {
  const place = Number.isFinite(d.lat) && Number.isFinite(d.lon)
  const o = {
    n: d.name.trim(), r: d.reason.trim(), t: minutes(d.at), l: d.lang,
    ...(place ? { a: deg(d.lat!), o: deg(d.lon!), c: d.accuracy == null ? undefined : Math.round(d.accuracy), p: d.placeAt == null ? undefined : minutes(d.placeAt) } : {}),
    d: d.address?.trim() ? cut(d.address.trim()) : undefined,
  }
  const bytes = new TextEncoder().encode(JSON.stringify(o))
  return HEAR_BASE + '#' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** The page's decoder, for tests. Anything broken gives null (the page then says the link is incomplete). */
export function readHear(hash: string): HearData | null {
  try {
    const bin = atob(hash.replace(/^#/, '').replace(/-/g, '+').replace(/_/g, '/'))
    const o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, c => c.charCodeAt(0))))
    if (!o || typeof o.n !== 'string' || !o.n.trim() || typeof o.r !== 'string' || !Number.isFinite(o.t)) return null
    const d: HearData = { name: o.n.slice(0, 60), reason: o.r.slice(0, 200), at: o.t * 60000, lang: o.l === 'te' ? 'te' : 'en' }
    if (Number.isFinite(o.a) && Number.isFinite(o.o) && Math.abs(o.a) <= 90 && Math.abs(o.o) <= 180) {
      d.lat = o.a
      d.lon = o.o
      if (Number.isFinite(o.c) && o.c >= 0) d.accuracy = o.c
      if (Number.isFinite(o.p)) d.placeAt = o.p * 60000
    }
    if (typeof o.d === 'string' && o.d.trim()) d.address = o.d.slice(0, 100)
    return d
  } catch {
    return null
  }
}
