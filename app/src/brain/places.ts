// Where the person is, and the hospitals, medical stores, labs and clinics around them.
// Address: Android's own address service; the open map (Photon, OpenStreetMap data) when that has none.
// Places: with the person's free Google Maps key, real star ratings and review counts. Without a key the open map gives names and
// distances but no ratings: Sara says so and offers Google Maps, which shows them. Nothing here is ever made up.
// The position leaves the phone only when the person asks, and only for that one question.
import type { Action, BrainInput, BrainReply, Lang } from '../core/types'
import { ASK, lastSaraLine, NO, phoneOpened, YES } from './rules'
import { mentions, normalize, pick, wordNumber } from './text'

export type Kind = 'hospital' | 'pharmacy' | 'lab' | 'dentist' | 'clinic'
export type PlaceAsk =
  | { what: 'where'; share?: boolean }
  | { what: 'near'; kind: Kind; spec: string; rated: boolean; min: number; nearest: boolean; openNow: boolean; urgent: boolean; town?: string; book?: boolean }

interface Place { name: string; lat: number; lon: number; metres: number; id?: string; stars?: number; reviews?: number; open?: boolean; phone?: string }

/** Tests put their own fetch here. */
export const net = { fetch: (url: string, init?: RequestInit) => fetch(url, init) }

// Exact strings: the next turn finds them in Sara's last line.
export const ASK_WAY = ['Shall I open the way to ', 'దారి గూగుల్ మ్యాప్స్‌లో చూపించమంటారా?'] as const
export const ASK_LIST = ['Shall I open the list with stars in Google Maps?', 'స్టార్ రేటింగ్‌లతో గూగుల్ మ్యాప్స్ తెరవమంటారా?'] as const
export const ASK_PHONE = ['Shall I open the phone with their number?', 'వాళ్ళ నంబర్‌తో ఫోన్ తెరవమంటారా?'] as const
// No hospital in India takes a booking from an app like this one, so she never says "booked": she finds the number, the person calls, she saves the time.
const CANT_BOOK = ["I can't book it myself. They give the appointment on the phone, and then I'll save it for you.", 'నేను స్వయంగా బుక్ చేయలేను. వాళ్ళు ఫోన్‌లో అపాయింట్‌మెంట్ ఇస్తారు, తర్వాత అది నేను సేవ్ చేస్తాను.'] as const

// Checked in this order: "eye hospital" before "doctor".
const KINDS: Record<Kind, { said: RegExp; osm: string[]; q: string; en: string; te: string }> = {
  hospital: { said: /\b(hospitals?|nursing homes?|aasupatri|asupatri|davakhana|davakana)\b|హాస్పిటల్|హాస్పటల్|ఆసుపత్రి|ఆస్పత్రి|దవాఖాన/, osm: ['amenity:hospital'], q: 'hospital', en: 'hospital', te: 'హాస్పిటల్' },
  pharmacy: { said: /\bmedicals?\b(?! (reports?|records?|papers?|tests?|college|certificate|history|help|emergency|conditions?|treatment|advice|care|attention|leave|insurance|check ?ups?|problems?|issues?))|\b(medicine|drug|mandula) ?(stores?|shops?|shapu)\b|\b(pharmac(y|ies)|chemists?)\b|మెడికల్|ఫార్మసీ|మందుల (షాపు|షాప్|దుకాణ)/, osm: ['amenity:pharmacy'], q: 'medical store pharmacy', en: 'medical store', te: 'మెడికల్ షాపు' },
  lab: { said: /\b(diagnostics?( cent(er|re)s?)?|labs?|laborator(y|ies)|(blood test|scan|scanning|x-?ray|mri) (cent(er|re)s?|place))\b|ల్యాబ్|డయాగ్నస్టిక్/, osm: ['healthcare:laboratory'], q: 'diagnostic centre lab', en: 'lab', te: 'ల్యాబ్' },
  dentist: { said: /\b(dentists?|dental (clinics?|hospitals?|doctors?)|teeth doctors?)\b|పళ్ళ డాక్టర్|పంటి డాక్టర్/, osm: ['amenity:dentist'], q: 'dentist', en: 'dentist', te: 'పళ్ళ డాక్టర్' },
  clinic: { said: /\b(clinics?|doctors?|specialists?|physicians?)\b|క్లినిక్|డాక్టర్/, osm: ['amenity:clinic', 'amenity:doctors'], q: 'doctor clinic', en: 'clinic', te: 'క్లినిక్' },
}
const SPEC_EN = String.raw`eye|ent|skin|heart|bone|ortho\w*|child|children'?s?|kids|women'?s?|maternity|cancer|kidney|neuro\w*|dental|veterinary|pet|govt|government|private|ayurved\w*|homeo\w*|mental`
const SPEC = new RegExp(String.raw`\b(${SPEC_EN})\b|కంటి|పిల్లల|గుండె|ఎముకల|చర్మ|ప్రభుత్వ`)
const NEAR = /\b(near(by|est)?|closest|close (by|to me)|around (me|here|us)|in (this|my) area|daggar?a?lo|daggara unna|sameepa\w*|chuttu ?pakkala|ikkada)\b|దగ్గర్లో|దగ్గరలో|దగ్గర ఉన్న|దగ్గరి(?!కి)|సమీప|చుట్టుపక్కల|ఇక్కడ/
const FIND = /\b(find|search|look(ing)? for|locate|where|is there|are there|any|which|what|suggest|recommend|show|tell|give|list|need|want|navigate|directions?|way|route|take me|go|reach|best|top|good|rat(ed|ing|ings)|stars?|reviews?|open|ekkada|vet[h]?uku|chupinch\w*|cheppu|cheppandi|kaa?vali|unda|unnaya|manchi|dh?aari)\b|ఎక్కడ|వెతుకు|వెతక|చూపించ|చెప్ప|కావాలి|ఉందా|ఉన్నాయా|మంచి|రేటింగ్|దారి/
const FILL = String.raw`(?:(?:the|a|an|any|some|one|just|only|me|to|for|us|good|best|nearest|closest|top|rated|nearby|\w+ rated|${SPEC_EN})\s+){0,5}`
const STRONG = new RegExp(String.raw`\b(?:find|search(?: for)?|locate|where(?:'s| is| are| can i (?:find|get))|navigate|directions?|way|route|take me|drive me|how (?:do|can) i (?:go|get|reach)|best|top rated|suggest|recommend|(?:tell|give|show|name)(?= (?:me |us )?(?:just |only )?(?:one|any|some)\b))\s+${FILL}(?:PLACE)`)
// "ఒక మెడికల్ షాపు చెప్పు": a wish. "ఒక డాక్టర్ చెప్పారు" (one doctor said) is none.
const ONE_TE = /(?:\b(?:oka|okati|edaina)\b|ఒక(?:టి)?(?![ఀ-౿])|ఏదైనా).*(?:\b(?:cheppu|cheppandi|ch?(?:oo?|u)pinch(?:u|andi))|చెప్పు|చెప్పండి|చూపించు|చూపించండి|సూచించు|సూచించండి)[\s.,!?]*$/
// One place is wanted, not a list: "suggest me one medical store".
const ONE = /^(?!.*\b(?:stores|shops|pharmacies|chemists|hospitals|clinics|doctors|labs|dentists|places)\b).*(?:\b(?:one|suggest|recommend|oka|okati|edaina)\b|ఒక(?:టి)?(?![ఀ-౿])|ఏదైనా|సూచించ)/
const NOT_NOW = /\b(don'?t|do not|didn'?t|never|not|was|were|went|yesterday|last (week|month|year|night)|admitted|discharged|should i|when to|works?|working)\b|వద్దు|వెళ్ళాను|వెళ్లాను/
const RATED = /\b(stars?|rat(ed|ing|ings)|reviews?|best|top|good|highest|manchi)\b|రేటింగ్|స్టార్|రివ్యూ|మంచి|బెస్ట్/
const MIN = /(\d(?:\.\d)?|three|four|five|మూడు|నాలుగు)\s*(?:\+|plus|and above|or more|or above)?\s*-?\s*(?:stars?|స్టార్)|(?:above|over|more than|at ?least|minimum)\s+(\d(?:\.\d)?)\b(?! ?(?:km|kilo|met))/

const WHERE = /\bwhere am i\b|\bwhere (are we|we are)\b|\bwhat(?:'s| is) this (place|location|address)\b|\b(?:my|our|current|exact|live)\b(?: (?:current|exact|live))* (?:location|address|position)\b|\b(nenu ekkada|location cheppu|naa? (location|address))\b|నేను ఎక్కడ|నా (లొకేషన్|అడ్రస్)|లొకేషన్ (చెప్ప|ఏమిటి|ఏంటి)|ఇది ఏ (ప్లేస్|చోటు|ఊరు)/
const WHERE_ASK = /\b(where|what|tell|say|show|know|get|find|see|check|share|send|cheppu|cheppandi|enti|ekkada)\b|\?|చెప్ప|ఏమిటి|ఏంటి|ఎక్కడ|పంపు|ఇది ఏ/
const SHARE = /\b(share|send|pampu|pampandi)\b|పంపు|పంపండి|షేర్/

const FULL_CHECK = 'full body checkup'
const CHECKUP = /\b(?:(?:full|whole|complete|master|annual) (?:body |health )*|body |health )check ?-?ups?\b|(?:బాడీ|హెల్త్) చెక/
const LAB_TEST = /\b(?:blood|urine|sugar|thyroid|lab) tests?\b|\b(?:scan|scanning|x-?ray|mri|ecg)\b|(?:రక్త|బ్లడ్|యూరిన్) ?(?:పరీక్ష|టెస్ట్)|స్కాన్/
/** Her question "Which doctor?" answered with "any good one": she looks for one. */
const ANY = /\b(?:any|anyone|don'?t know|no idea|you (?:choose|suggest|tell)|suggest|nearest|best|good one|evaraina|teliyadu)\b|ఎవరైనా|ఏదైనా|తెలియదు|తెలీదు|నువ్వే/
const WISH = /\b(?:suggest|recommend|show|find|where|best|cheppu|cheppandi|ch?(?:oo?|u)pinch\w*|ekkada)\b|చూపించ|చెప్ప|ఎక్కడ|కావాలి/
const APPOINTMENT = /\bappointments?\b|\bappt\b|అపాయింట్ ?మెం/
const BOOK = /\b(?:book|schedule|fix|arrange)\b|\b(?:get|make|take|need|want) (?:me )?(?:an? )?(?:\w+ ){0,2}appointment\b|బుక్|అపాయింట్ ?మెంట్ (?:కావాలి|తీసుకో)/
const OWN_DOCTOR = /\bmy (?:\w+ )?(?:doctor|dentist|clinic)\b|\bdr\b|\bdoctor (?!appointments?\b|clinics?\b|near|in\b|for\b|book|visits?\b|please|now|today|tomorrow|who|with)[a-z]{3,}|(?:మా|నా) డాక్టర్/
const CLOCK = /\b\d{1,2}(?::\d\d)? ?(?:am|pm|o'?clock|a\.m|p\.m)\b|\bat \d|గంట/
/** Booking at a place not chosen yet. "Book Dr. Rao on Friday" and "dentist on Monday at 5 pm" are visits for her own list (rules.ts). */
const books = (t: string, kind: Kind) => BOOK.test(t) && (APPOINTMENT.test(t) || CHECKUP.test(t) || kind === 'hospital' || kind === 'lab') && kind !== 'pharmacy' && !OWN_DOCTOR.test(t) && !CLOCK.test(t)
  && (kind !== 'clinic' || SPEC.test(t) || /\bclinic\b|క్లినిక్/.test(t))

const CITY = /\b(?:in|at) (?:the )?(tirupati|tirumala|hyderabad|secunderabad|vijayawada|visakhapatnam|vizag|guntur|nellore|kurnool|kadapa|chittoor|anantapur|rajahmundry|kakinada|ongole|warangal|karimnagar|khammam|nizamabad|bengaluru|bangalore|chennai|mumbai|delhi|pune|kolkata)\b|\b(tirupati|hyderabad|vijayawada|vizag|guntur|nellore|kurnool|kadapa|chittoor|warangal|bangalore|chennai) ?lo\b|(తిరుపతి|హైదరాబాద్|విజయవాడ|విశాఖపట్నం|వైజాగ్|గుంటూరు|నెల్లూరు|కర్నూలు|కడప|చిత్తూరు|అనంతపురం|వరంగల్|బెంగళూరు|చెన్నై) ?లో/
// Any other town, only right after the kind of place: "hospital in Srikalahasti". Not "pain in chest", not "in this area".
const TOWN = /\b(?:hospitals?|clinics?|stores?|shops?|medicals?|pharmac(?:y|ies)|labs?|dentists?|doctors?|cent(?:er|re)s?)(?: (?:only|please|near me|nearby))* in (?!(?:the|this|that|these|my|your|our|his|her|an?|any|here|case|which|where|front|night|emergency|pain|need|india|telugu|english|hindi|area|town|city)\b)([a-z]{3,}(?: [a-z]{3,})?)(?= (?:please|now|only|for|with|that|which|and|so|today)\b|[.,!?]|$)/
const townIn = (t: string) => { const m = CITY.exec(t) ?? TOWN.exec(t); return (m?.[1] ?? m?.[2] ?? m?.[3])?.replace(/\b[a-z]/g, (x) => x.toUpperCase()) }

/** What place the person is asking about, or null. */
export function placeAsk(u: string): PlaceAsk | null {
  const t = normalize(u)
  const words = t.split(' ').length
  if (WHERE.test(t) && (WHERE_ASK.test(t) || words <= 3) && !/\b(change|update|edit|save|set|is \d)\b/.test(t)) return { what: 'where', ...(SHARE.test(t) ? { share: true } : {}) }
  const kind = (['dentist', 'hospital', 'pharmacy', 'lab', 'clinic'] as const).find((k) => KINDS[k].said.test(t)) ?? (BOOK.test(t) && LAB_TEST.test(t) ? 'lab' : CHECKUP.test(t) && (BOOK.test(t) || NEAR.test(t) || /\b(?:where|suggest|recommend|best|which)\b|ఎక్కడ/.test(t)) ? 'hospital' : undefined)
  if (!kind || NOT_NOW.test(t)) return null
  const said = KINDS[kind].said.source
  const strong = new RegExp(STRONG.source.replace('PLACE', () => said)).test(t) || (RATED.test(t) && /\b(by|with|above|based on)\b|\bstars?\b|రేటింగ్|స్టార్/.test(t) && kind !== 'clinic')
  const book = books(t, kind), checkup = CHECKUP.test(t), town = townIn(t)
  if (!strong && !book && !(checkup && (!KINDS[kind].said.test(t) || WISH.test(t))) && !ONE_TE.test(t) && !((NEAR.test(t) || town) && (FIND.test(t) || words <= 6))) return null
  const m = MIN.exec(t)
  const min = m ? (wordNumber(m[1] ?? m[2]) ?? 0) : 0
  return {
    what: 'near', kind, spec: checkup ? FULL_CHECK : SPEC.exec(t)?.[0] ?? '', ...(book ? { book } : {}), ...(town ? { town } : {}), rated: RATED.test(t) || min > 0, min: min <= 5 ? min : 0,
    nearest: /\b(nearest|closest)\b|దగ్గరి(?!కి)/.test(t), openNow: /\bopen now\b|\bopen at night\b|\b24 ?(hours|x ?7|\/ ?7)\b/.test(t),
    urgent: /\b(urgent(ly)?|quick(ly)?|immediately|fast|now|ventane|tondaraga)\b|వెంటనే|తొందరగా/.test(t),
  }
}

// ---------------------------------------------------------------- distance, ranking, words

export function metresBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}
export function far(m: number, lang: Lang): string {
  if (m < 950) { const n = Math.max(50, Math.round(m / 50) * 50); return pick(lang, `${n} metres`, `${n} మీటర్లు`) }
  const km = m < 10_000 ? (m / 1000).toFixed(1).replace(/\.0$/, '') : String(Math.round(m / 1000))
  return pick(lang, km === '1' ? '1 kilometre' : `${km} kilometres`, `${km} కిలోమీటర్లు`)
}
/** A place with 5 stars from 2 people does not beat one with 4.6 from 2,000: few reviews pull the stars towards the usual 3.8. */
export const trust = (p: { stars?: number; reviews?: number }) => ((p.stars ?? 0) * (p.reviews ?? 0) + 3.8 * 30) / ((p.reviews ?? 0) + 30)

const YOU_ARE = ['You are at ', 'మీరు ఇక్కడ ఉన్నారు: ', 'You are near ', 'మీరు దీని దగ్గర ఉన్నారు: '] as const
/** Sara's line with the person's address stays on the phone: it does not go to Claude with the next question. */
export const hideAddress = (said: string) => (YOU_ARE.some((x) => said.startsWith(x)) ? '(I told them their address.)' : said)

/** "VMC5+8QP, Velankani Road, Bengaluru, Karnataka 560100, India": no map code, no country, and the PIN in two halves so the voice can read it. */
export const tidyAddress = (a: string) =>
  a.replace(/^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3},?\s*/i, '').replace(/,?\s*(India|భారతదేశం|ఇండియా)\.?$/i, '').replace(/\b(\d{3})(\d{3})$/, 'PIN $1 $2').trim()
    .split(/,\s*/).filter((x, i, all) => !all.slice(i + 1).some((y) => y.toLowerCase() === x.toLowerCase())).join(', ') // "RAMPURAM, Rampuram"

/** "Aster Narayanadri Hospital - Multispeciality Hospital in Tirupati": shops write their advertising into the name. Only the name is said. */
export const shortName = (n: string) => { const first = n.split(/\s+[-–—|:•]+\s*|\s*[|•(]/)[0].trim(); return first.length > 3 ? first : n.trim() }

// ---------------------------------------------------------------- the services

async function json(url: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const r = await net.fetch(url, { ...init, signal: AbortSignal.timeout(12_000) })
  if (!r.ok) throw new Error(`http_${r.status}`)
  return r.json() as Promise<Record<string, unknown>>
}
const OSM = 'https://photon.komoot.io/reverse'
/** A search around here does not need the exact spot: about 100 m is sent, the distances are worked out on the phone. */
const rough = (x: number) => Math.round(x * 1000) / 1000
interface Feature { properties: Record<string, string | undefined>; geometry: { coordinates: [number, number] } }
async function photon(lat: number, lon: number, rest: string): Promise<Feature[]> {
  const d = await json(`${OSM}?lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}${rest}`)
  return Array.isArray(d.features) ? (d.features as Feature[]) : []
}

async function osmAddress(lat: number, lon: number): Promise<string | null> {
  const p = (await photon(lat, lon, '&limit=1&lang=en'))[0]?.properties
  if (!p) return null
  const parts = [p.name, p.street, p.locality, p.district, p.city, [p.state, p.postcode].filter(Boolean).join(' ')]
  return [...new Set(parts.filter((x): x is string => !!x))].join(', ') || null
}

async function osmPlaces(ask: PlaceAsk & { what: 'near' }, at: { lat: number; lon: number }): Promise<Place[]> {
  const tags = KINDS[ask.kind].osm.map((t) => `&osm_tag=${t}`).join('')
  let found: Feature[] = []
  for (const km of [5, 25]) { found = await photon(rough(at.lat), rough(at.lon), `&radius=${km}&limit=15${tags}`); if (found.some((f) => f.properties.name)) break }
  const seen = new Set<string>()
  // Volunteers also mark medical shops, opticians and animal clinics as hospitals: their names give them away.
  const wrong = ask.kind === 'hospital' || ask.kind === 'clinic' ? /\b(medicals|medical (shop|store|hall)s?|pharma\w*|chemists?|drug|optic\w*|vet\w*|pet|animal|labs?|diagnostics?)\b/i : null
  return found.filter((f) => f.properties.name && !(wrong?.test(f.properties.name) && !/\b(hospital|college)\b/i.test(f.properties.name)) && !/\b(veterinary|pet|animal)\b/i.test(f.properties.name))
    .map((f) => { const [lon, lat] = f.geometry.coordinates; return { name: f.properties.name!, lat, lon, metres: metresBetween(at, { lat, lon }) } })
    .sort((a, b) => a.metres - b.metres)
    .filter((p) => !seen.has(p.name) && seen.add(p.name))
}

async function googlePlaces(ask: PlaceAsk & { what: 'near' }, at: { lat: number; lon: number }, key: string, lang: Lang): Promise<Place[]> {
  const d = await json('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', 'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.rating,places.userRatingCount,places.currentOpeningHours.openNow,places.internationalPhoneNumber',
    },
    body: JSON.stringify({
      textQuery: [ask.spec, KINDS[ask.kind].q, ask.town && `in ${ask.town}`].filter(Boolean).join(' '), languageCode: lang, regionCode: 'IN', pageSize: 20,
      ...(ask.town ? {} : { locationBias: { circle: { center: { latitude: rough(at.lat), longitude: rough(at.lon) }, radius: 5000 } } }),
      ...(ask.openNow ? { openNow: true } : {}), ...(ask.nearest ? { rankPreference: 'DISTANCE' } : {}),
    }),
  })
  type G = { id: string; displayName?: { text?: string }; location?: { latitude: number; longitude: number }; rating?: number; userRatingCount?: number; currentOpeningHours?: { openNow?: boolean }; internationalPhoneNumber?: string }
  const all = ((d.places as G[] | undefined) ?? []).filter((p) => p.displayName?.text && p.location).map((p): Place => ({
    name: shortName(p.displayName!.text!), id: p.id, phone: p.internationalPhoneNumber?.replace(/[^+\d]/g, '') || undefined, lat: p.location!.latitude, lon: p.location!.longitude, stars: p.rating, reviews: p.userRatingCount, open: p.currentOpeningHours?.openNow,
    metres: metresBetween(at, { lat: p.location!.latitude, lon: p.location!.longitude }),
  }))
  if (ask.town) return all
  const close = all.filter((p) => p.metres <= 10_000)
  return close.length ? close : all.filter((p) => p.metres <= 40_000)
}

// ---------------------------------------------------------------- what Sara says

// The places she named last, so "yes" and "the second one" find their way. Lives only while the app is open.
let offer: { at: number; kind: Kind; spec: string; town?: string; book?: boolean; places: Place[] } | null = null

const wayUrl = (p: Place) => `https://www.google.com/maps/dir/?api=1&destination=${p.id ? `${encodeURIComponent(p.name)}&destination_place_id=${encodeURIComponent(p.id)}` : `${p.lat},${p.lon}`}`
const placeUrl = (p: Place) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name)}${p.id ? `&query_place_id=${encodeURIComponent(p.id)}` : ''}`
const listUrl = (kind: Kind, spec: string, town?: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`best rated ${[spec, KINDS[kind].en].filter(Boolean).join(' ')} ${town ? `in ${town}` : 'near me'}`)}`

const rep = (lang: Lang, text: string, o: { actions?: Action[]; listenAgain?: boolean; end?: boolean } = {}): BrainReply =>
  ({ text, lang, actions: o.actions ?? [], source: 'rules', listenAgain: !!o.listenAgain, ...(o.end ? { end: true } : {}) })

const GO = /\b(navigate|take me|directions?|(show|open) (me )?(the )?(way|route|map)|start|lets go|let's go|dh?aari)\b|దారి|తీసుకెళ్ళు|తీసుకెళ్లు/
// "Show me", "open it": a yes to what she offered. "Show me my medicines" is not.
const SHOW = /^(?:(?:yes|yeah|ok|okay|sure|please|sare|avunu|అవును|సరే)[\s,]+)*(?:(?:show|open|display)(?: (?:me|us|it|that|this|them|now|please|the|in|on|google|maps?))*|(?:open|ఓపెన్) (?:chey\w*|చెయ్యి|చేయి|చెయ్యండి|చేయండి)|ch?(?:oo?|u)pinch\w*|teruvu|చూపించు|చూపించండి|తెరువు|తెరవండి|ఓపెన్)[\s.,!?]*$/
// She named some, and others are wanted: the full list.
const MORE = /\b(stars?|ratings?|reviews?|list|nearer|closer)\b|\b(an)?other (ones?|places?|shops?|stores?|hospitals?|clinics?|doctors?|labs?)\b|రేటింగ్|స్టార్|ఇంకా దగ్గర|వేరే (షాప|హాస్పిటల్|డాక్టర్)/
const NTH = [/\b(first|1st|number one)\b|మొదటి/, /\b(second|2nd|number two|next one|rendo)\b|రెండో/, /\b(third|3rd|number three|moodo)\b|మూడో/]

// "Call them", "their phone number", "book an appointment there": she opens the phone with the number, the person presses Call.
const PHONE = /\b(?:call|phone|ring|contact)(?: up| to)? (?:them|it|there|that|this|(?:the |that |this )?(?:hospital|clinic|lab|store|shop|pharmacy|dentist|first|second|third|one)\b)|\b(?:their|its|that|the) (?:(?:phone|contact|mobile) )?number\b|^(?:(?:what is|what's|give|tell|show|me|the) )*(?:phone|contact|mobile) number\b|(?:వాళ్ళకి|వాళ్లకి|వారికి|అక్కడికి|దానికి|షాపుకి|హాస్పిటల్ ?కి) (?:ఫోన్|కాల్)|(?:వాళ్ళ|వాళ్ల|వారి) (?:ఫోన్ )?నంబర్|^ఫోన్ నంబర్|\b(?:vall?aki|vaall?aki|akkadiki|hospital ?ki) (?:phone|call)/

/** "Yes", "the second one", "take me there", "call them", after Sara named places. */
function followPlaces(input: BrainInput, lang: Lang): BrainReply | null {
  if (!offer || input.now.getTime() - offer.at > 10 * 60_000) return null
  const t = normalize(input.utterance)
  const last = lastSaraLine(input.history, input.utterance, input.now) ?? ''
  const way = ASK_WAY.some((q) => last.includes(q))
  const list = ASK_LIST.some((q) => last.includes(q))
  const ring = ASK_PHONE.some((q) => last.includes(q))
  const short = t.split(' ').length <= 7
  const phone = short && !NO.test(t) && offer.places.some((p) => last.includes(p.name)) && (PHONE.test(t) || (BOOK.test(t) && !CLOCK.test(t) && !OWN_DOCTOR.test(t)))
    && !/\b(?:my|ambulance|police|helpline|emergency)\b|నా |మా /.test(t) && !input.state.contacts.some((c) => mentions(t, c.name))
  if (!way && !list && !ring && !phone && !(GO.test(t) && short)) return null
  const nth = short ? NTH.findIndex((re) => re.test(t)) : -1
  const named = offer.places.find((p) => mentions(t, p.name.split(/[\s,]+/).filter((w) => !/hospital|clinic|medical|pharmacy|store|the/i.test(w)).join(' ')))
  const to = nth >= 0 ? offer.places[nth] : named
  if (!to && (way || list || ring) && NO.test(t)) return rep(lang, pick(lang, "Okay. I'm here if you need me.", 'సరే. అవసరమైతే నేను ఇక్కడే ఉన్నాను.'))
  if (!to && ((list && (YES.test(t) || SHOW.test(t))) || (short && MORE.test(t)))) {
    return rep(lang, pick(lang, 'Opening Google Maps with the star ratings.', 'స్టార్ రేటింగ్‌లతో గూగుల్ మ్యాప్స్ తెరుస్తున్నాను.'), { actions: [{ type: 'maps.open', url: listUrl(offer.kind, offer.spec, offer.town) }], end: true })
  }
  const call = phone || (ring && (YES.test(t) || SHOW.test(t)) && !GO.test(t)) ? to ?? offer.places[0] : undefined
  if (call?.phone) return rep(lang, phoneOpened(call.name, !!offer.book || BOOK.test(t), lang), { actions: [{ type: 'dial', phone: call.phone }], end: true })
  if (call) {
    return rep(lang, pick(lang, `I don't have the phone number of ${call.name}. I'm opening it in Google Maps, which may show the number.`, `${call.name} ఫోన్ నంబర్ నా దగ్గర లేదు. గూగుల్ మ్యాప్స్‌లో తెరుస్తున్నాను, అక్కడ ఉండవచ్చు.`),
      { actions: [{ type: 'maps.open', url: placeUrl(call) }], end: true })
  }
  const go = to ?? (YES.test(t) || SHOW.test(t) || GO.test(t) ? offer.places[0] : undefined)
  if (!go) return null
  return rep(lang, pick(lang, `Opening the way to ${go.name} in Google Maps. Press Start there. Go safely.`, `${go.name} దారి గూగుల్ మ్యాప్స్‌లో తెరుస్తున్నాను. అక్కడ స్టార్ట్ నొక్కండి. జాగ్రత్తగా వెళ్ళండి.`),
    { actions: [{ type: 'maps.open', url: wayUrl(go) }], end: true })
}

const starLine = (p: Place, lang: Lang) => [
  p.stars ? pick(lang, `${p.stars} stars from ${(p.reviews ?? 0).toLocaleString('en-IN')} reviews`, `${p.stars} స్టార్లు, ${(p.reviews ?? 0).toLocaleString('en-IN')} రివ్యూలు`) : '',
  far(p.metres, lang) + pick(lang, ' away', ' దూరం'),
  p.open === true ? pick(lang, 'open now', 'ఇప్పుడు తెరిచి ఉంది') : p.open === false ? pick(lang, 'closed now', 'ఇప్పుడు మూసి ఉంది') : '',
].filter(Boolean).join(', ')

async function near(ask: PlaceAsk & { what: 'near' }, at: { lat: number; lon: number }, input: BrainInput, lang: Lang): Promise<BrainReply> {
  const k = KINDS[ask.kind]
  const checkup = ask.spec === FULL_CHECK
  const what = checkup ? pick(lang, k.en, `ఫుల్ బాడీ చెకప్ చేసే ${k.te}`) : pick(lang, [ask.spec, k.en].filter(Boolean).join(' '), [ask.spec, k.te].filter(Boolean).join(' '))
  const here = ask.town ? pick(lang, `in ${ask.town}`, `${ask.town}లో`) : pick(lang, 'near you', 'దగ్గర్లో')
  const forIt = checkup ? pick(lang, ' for a full body checkup', '') : ''
  const L = lang === 'te' ? 1 : 0
  const urgent = ask.urgent && ask.kind === 'hospital' ? pick(lang, 'If someone is in danger, call 112 first. ', 'ఎవరైనా ప్రమాదంలో ఉంటే ముందు 112కి ఫోన్ చేయండి. ') : ''
  const one = ask.book || ONE.test(normalize(input.utterance))
  const key = input.phone?.mapsKey
  let places: Place[] = []
  if (key) {
    try { places = await googlePlaces(ask, at, key, lang) } catch { /* key refused, or the day's free searches are used up: the open map answers */ }
  }
  const stars = places.some((p) => p.stars)
  if (stars) {
    const good = places.filter((p) => p.stars && p.stars >= ask.min)
    const pool = good.length ? good : places.filter((p) => p.stars)
    // Open places first; then the nearest when that was asked, else the best that enough people agree on.
    pool.sort((a, b) => Number(a.open === false) - Number(b.open === false) || (ask.nearest ? a.metres - b.metres : trust(b) - trust(a)))
    const reach = ask.book ? pool.filter((p) => p.phone) : []
    const top = (reach.length ? reach : pool).slice(0, one ? 1 : 3)
    offer = { at: input.now.getTime(), kind: ask.kind, spec: ask.spec, town: ask.town, book: ask.book || checkup, places: top }
    const none = ask.min && !good.length ? pick(lang, `No ${what} ${here} has ${ask.min} stars or more. `, `దగ్గర్లో ${ask.min} స్టార్లు ఉన్న ${what} లేదు. `) : ''
    const head = ask.nearest ? pick(lang, `On Google Maps the nearest ${what}${forIt} is`, `గూగుల్ మ్యాప్స్‌లో దగ్గరి ${what}:`) : pick(lang, `On Google Maps the best rated ${what} ${here}${forIt} is`, `గూగుల్ మ్యాప్స్‌లో ${here} మంచి రేటింగ్ ఉన్న ${what}:`)
    const rest = top.slice(1).map((p) => `${p.name}, ${starLine(p, lang)}`).join(pick(lang, '. Then ', '. తర్వాత '))
    const next = top[0].phone && (ask.book || checkup) ? `${ask.book ? `${CANT_BOOK[L]} ` : ''}${ASK_PHONE[L]}`
      : (ask.book ? pick(lang, "I can't book it myself, and Google Maps shows no phone number for it. ", 'నేను స్వయంగా బుక్ చేయలేను, గూగుల్ మ్యాప్స్‌లో వాళ్ళ నంబర్ కూడా లేదు. ') : '') + (lang === 'te' ? `${top[0].name} ${ASK_WAY[1]}` : `${ASK_WAY[0]}${top[0].name}?`)
    return rep(lang, `${urgent}${none}${head} ${top[0].name}, ${starLine(top[0], lang)}.${rest ? pick(lang, ' Next is ', ' తర్వాత ') + rest + '.' : ''} ${next}`, { listenAgain: true })
  }
  if (ask.town && !places.length) { // the open map is asked around here only
    offer = { at: input.now.getTime(), kind: ask.kind, spec: ask.spec, town: ask.town, places: [] }
    return rep(lang, `${urgent}${pick(lang, `Google Maps shows every ${what} ${here}${forIt}, with stars and phone numbers.`, `${here} ఉన్న ${what}, స్టార్లు, ఫోన్ నంబర్లు గూగుల్ మ్యాప్స్ చూపిస్తుంది.`)} ${ASK_LIST[L]}`, { listenAgain: true })
  }
  if (!places.length) places = await osmPlaces(ask, at)
  const top = places.slice(0, 3)
  offer = { at: input.now.getTime(), kind: ask.kind, spec: ask.spec, book: ask.book, places: top }
  // Stars, "eye hospital" and "open now" are on Google Maps only: say so, and offer it. The open map also misses places: in one
  // real try it had nothing closer than 2.4 km where Google had a hospital at 650 m. So a far "nearest" is not called the nearest.
  const onGoogle = ask.rated || !!ask.spec || ask.openNow || (top[0]?.metres ?? 0) > 1000
  if (!top.length) return rep(lang, `${urgent}${pick(lang, `I don't know a ${what} near here, but Google Maps may.`, `దగ్గర్లో ${what} నాకు తెలియదు, గూగుల్ మ్యాప్స్‌లో ఉండవచ్చు.`)} ${ASK_LIST[L]}`, { listenAgain: true })
  if (ask.book) {
    return rep(lang, `${urgent}${pick(lang, `The nearest ${k.en} I know is ${top[0].name}, ${far(top[0].metres, lang)} away. I can't book it myself, and I don't have their phone number. Google Maps shows it.`,
      `నాకు తెలిసిన దగ్గరి ${k.te}: ${top[0].name}, ${far(top[0].metres, lang)} దూరం. నేను స్వయంగా బుక్ చేయలేను, వాళ్ళ నంబర్ నా దగ్గర లేదు. గూగుల్ మ్యాప్స్ చూపిస్తుంది.`)} ${ASK_LIST[L]}`, { listenAgain: true })
  }
  if (one && !ask.rated && !ask.spec && !ask.openNow) {
    const [p] = top
    const nearer = p.metres > 1000 ? pick(lang, ' Google Maps may know a nearer one.', ' ఇంకా దగ్గరిది గూగుల్ మ్యాప్స్‌లో ఉండవచ్చు.') : ''
    return rep(lang, `${urgent}${pick(lang, `The nearest ${k.en} I know is ${p.name}, ${far(p.metres, lang)} away.`, `నాకు తెలిసిన దగ్గరి ${k.te}: ${p.name}, ${far(p.metres, lang)} దూరం.`)}${nearer} ${lang === 'te' ? `${p.name} ${ASK_WAY[1]}` : `${ASK_WAY[0]}${p.name}?`}`, { listenAgain: true })
  }
  const names = top.map((p) => `${p.name}, ${far(p.metres, lang)}${pick(lang, '', ' దూరం')}`).join('; ')
  const plain = KINDS[ask.kind]
  const found = pick(lang, `Near you: ${names}.`, `దగ్గర్లో ఉన్న ${plain.te}: ${names}.`)
  return onGoogle
    ? rep(lang, `${urgent}${found} ${ask.spec ? pick(lang, `To pick out ${what}s and see the stars you need Google Maps.`, 'ఏది ఏ రకమో, స్టార్లు ఎన్నో గూగుల్ మ్యాప్స్ చూపిస్తుంది.') : pick(lang, "I don't know every place here, and I can't see their stars. Google Maps can.", 'ఇక్కడ ఉన్నవన్నీ నాకు తెలియవు, స్టార్లు కూడా కనిపించవు. గూగుల్ మ్యాప్స్ చూపిస్తుంది.')} ${ASK_LIST[L]}`, { listenAgain: true })
    : rep(lang, `${urgent}${found} ${lang === 'te' ? `${top[0].name} ${ASK_WAY[1]}` : `${ASK_WAY[0]}${top[0].name}?`}`, { listenAgain: true })
}

/** Finds the person, then answers. Also used when Claude understood the question where the rules did not. */
export async function answerPlace(ask: PlaceAsk, input: BrainInput, lang: Lang): Promise<BrainReply> {
  if (!input.phone) return rep(lang, pick(lang, "I can't see where you are on this device.", 'ఈ పరికరంలో మీరు ఎక్కడ ఉన్నారో చూడలేను.'))
  if (ask.what === 'near' && !input.online) {
    return rep(lang, pick(lang, 'I need the internet to find places near you, and it is off right now. If someone is in danger, call 112 or say "help".', 'దగ్గర్లో ఉన్నవి వెతకడానికి ఇంటర్నెట్ కావాలి, ఇప్పుడు లేదు. ఎవరైనా ప్రమాదంలో ఉంటే 112కి ఫోన్ చేయండి, లేదా "సహాయం కావాలి" అనండి.'))
  }
  const at = await input.phone.locate(ask.what === 'where' ? 15_000 : 5000 /* the A36 indoors: 14 m after 3 s, 5 to 9 m after 11 to 16 s */)
  if ('error' in at) {
    if (at.error === 'no_permission') {
      return rep(lang, pick(lang, "I'm not allowed to see your location yet. In Settings, under \"What the phone allows\", press Allow next to Location. Then ask me again.", 'మీ లొకేషన్ చూడడానికి నాకు ఇంకా అనుమతి లేదు. సెట్టింగ్స్‌లో ఫోన్ అనుమతులు కింద లొకేషన్ పక్కన అనుమతించు నొక్కండి. తర్వాత మళ్ళీ అడగండి.'))
    }
    return rep(lang, at.error === 'off'
      ? pick(lang, "Location is switched off on your phone. Swipe down from the top, switch Location on, and ask me again.", 'మీ ఫోన్‌లో లొకేషన్ ఆఫ్‌లో ఉంది. పై నుంచి కిందికి లాగి లొకేషన్ ఆన్ చేసి, మళ్ళీ అడగండి.')
      : pick(lang, "I couldn't find your position just now. Go near a window or outside and ask me again.", 'ఇప్పుడు మీ స్థానం దొరకలేదు. కిటికీ దగ్గరికి లేదా బయటికి వెళ్ళి మళ్ళీ అడగండి.'))
  }
  if (ask.what === 'near') {
    try { return await near(ask, at, input, lang) } catch {
      return rep(lang, pick(lang, "I couldn't reach the map just now. Please ask me again in a moment.", 'ఇప్పుడు మ్యాప్ అందలేదు. కాసేపాగి మళ్ళీ అడగండి.'))
    }
  }
  const raw = (await input.phone.address(at.lat, at.lon, lang)) ?? (input.online ? await osmAddress(at.lat, at.lon).catch(() => null) : null)
  const m = Math.max(1, Math.round(at.accuracy))
  const sure = m <= 50
  const exact = sure ? pick(lang, `This is exact to about ${m} metre${m === 1 ? '' : 's'}.`, `ఇది సుమారు ${m} మీటర్ల వరకు ఖచ్చితం.`)
    : pick(lang, `I'm only sure to within ${far(m, 'en')}. Go near a window or outside and ask again, and I will be more exact.`, `ఇది ${far(m, 'te')} వరకు మాత్రమే ఖచ్చితం. కిటికీ దగ్గరికి లేదా బయటికి వెళ్ళి మళ్ళీ అడగండి.`)
  // Not sure of the spot: then the house number is a guess, and Sara does not guess.
  const address = raw && (sure ? tidyAddress(raw) : tidyAddress(raw).split(', ').filter((x) => !/\d/.test(x) || /PIN/.test(x)).join(', '))
  if (ask.share) {
    const link = `https://maps.google.com/?q=${at.lat.toFixed(6)},${at.lon.toFixed(6)}`
    return rep(lang, pick(lang, 'Choose who to send it to.', 'ఎవరికి పంపాలో ఎంచుకోండి.'), { actions: [{ type: 'share', text: `${address ? `${address}\n` : ''}${link}` }], end: true })
  }
  if (!address) return rep(lang, `${pick(lang, "I know your spot on the map, but I can't read its address without the internet.", 'మ్యాప్‌లో మీ చోటు తెలుసు, కానీ ఇంటర్నెట్ లేకుండా అడ్రస్ చెప్పలేను.')} ${exact}`)
  return rep(lang, `${`${YOU_ARE[(sure ? 0 : 2) + (lang === 'te' ? 1 : 0)]}${address}.`} ${exact}`)
}

/** Sara's answer about places, or null when the person is not asking about one. */
export async function placesReply(input: BrainInput, lang: Lang): Promise<BrainReply | null> {
  const t = normalize(input.utterance)
  const anyDoctor = ASK.apptDoctor.some((q) => lastSaraLine(input.history, input.utterance, input.now)?.includes(q)) && ANY.test(t) && t.split(' ').length <= 8
  const ask: PlaceAsk | null = anyDoctor ? { what: 'near', spec: SPEC.exec(t)?.[0] ?? '', rated: true, min: 0, nearest: false, openNow: false, urgent: false, kind: 'clinic', town: townIn(t), book: true } : placeAsk(input.utterance)
  // "Yes, take me to the hospital" after she named hospitals is an answer, not a new search.
  const answers = ask?.what === 'near' && ask.kind === offer?.kind && (YES.test(t) || GO.test(t))
  return (!ask || answers ? followPlaces(input, lang) : null) ?? (ask ? answerPlace(ask, input, lang) : null)
}
