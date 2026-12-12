// Where am I, and hospitals and medical stores nearby: what counts as such a question, the honest answers, and the way to Google Maps.
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BrainInput, BrainReply, ChatTurn } from '../core/types'
import { buildChatRequest, transport } from './claude'
import { detectEmergency, respond } from './index'
import { far, hideAddress, net, placeAsk, tidyAddress, trust } from './places'
import { demoState, input, NOW } from './test-fixtures'

const HERE = { lat: 12.8452, lon: 77.6602, accuracy: 8 }
const realFetch = net.fetch
const realClaude = transport.fetch
let sent: { url: string; init?: RequestInit }[] = []
/** Answers by the first part of the address that fits. */
function fake(map: Record<string, unknown>) {
  sent = []
  net.fetch = async (url, init) => {
    sent.push({ url, init })
    const hit = Object.entries(map).find(([k]) => url.includes(k))
    if (!hit) throw new Error('no network in this test: ' + url)
    return typeof hit[1] === 'number' ? new Response('{}', { status: hit[1] }) : new Response(JSON.stringify(hit[1]), { status: 200 })
  }
}
beforeEach(() => fake({}))
afterEach(() => { net.fetch = realFetch; transport.fetch = realClaude })

const phone = (o: Partial<NonNullable<BrainInput['phone']>> = {}): NonNullable<BrainInput['phone']> => ({
  locate: async () => HERE, address: async () => 'VMC5+8QP, 14 Velankani Road, Electronic City, Bengaluru, Karnataka 560100, India', mapsKey: null, ...o,
})
const ask = (u: string, o: Partial<BrainInput> = {}) => respond({ ...input(u, { online: true }), phone: phone(), ...o })
/** The next turn, with Sara's answer as the last line of the chat. */
const then = (last: BrainReply, u: string, o: Partial<BrainInput> = {}) => {
  const history: ChatTurn[] = [{ id: 's', at: NOW.getTime() - 1000, role: 'sara', text: last.text, lang: last.lang }]
  return ask(u, { history, ...o })
}
const osm = (...p: [string, number, number][]) => ({ features: p.map(([name, lat, lon]) => ({ properties: { name }, geometry: { coordinates: [lon, lat] } })) })
const g = (name: string, rating: number | undefined, n: number | undefined, dLat: number, open?: boolean) => ({
  id: 'id-' + name.replace(/\W/g, ''), displayName: { text: name }, location: { latitude: HERE.lat + dLat, longitude: HERE.lon }, rating, userRatingCount: n, currentOpeningHours: open === undefined ? undefined : { openNow: open },
})
const url = (r: BrainReply) => { const a = r.actions[0]; return a?.type === 'maps.open' ? a.url : '' }

describe('what people say', () => {
  it.each([
    ['find near me medical store by star ratings', 'pharmacy', true], ['find a hospital near me by star ratings', 'hospital', true],
    ['Find near me hospital', 'hospital', false], ['nearest hospital', 'hospital', false], ['where is the nearest medical shop?', 'pharmacy', false],
    ['is there any medical store nearby', 'pharmacy', false], ['show me good hospitals near me', 'hospital', true], ['best rated hospital near me', 'hospital', true],
    ['hospitals with 4 star rating near me', 'hospital', true], ['which medical shop is open now near me', 'pharmacy', false], ['I need a pharmacy near me', 'pharmacy', false],
    ['navigate to the nearest hospital', 'hospital', false], ['take me to a hospital', 'hospital', false], ['find an eye hospital', 'hospital', false],
    ['blood test centre near me', 'lab', false], ['find a dentist near me', 'dentist', false], ['find a good doctor near me', 'clinic', true],
    ['daggarlo medical shop ekkada undi', 'pharmacy', false], ['daggarlo manchi hospital cheppu', 'hospital', true],
    ['దగ్గర్లో మెడికల్ షాపు చూపించు', 'pharmacy', false], ['దగ్గర్లో మంచి హాస్పిటల్ ఎక్కడ ఉంది', 'hospital', true], ['దగ్గరలో ఉన్న ఆసుపత్రి చెప్పు', 'hospital', false],
    ['hospital near me', 'hospital', false], ['medical stores near me', 'pharmacy', false], ['search for hospitals in this area', 'hospital', false],
  ])('%s', (u, kind, rated) => {
    expect(detectEmergency(u).level).toBe('none')
    expect(placeAsk(u)).toMatchObject({ what: 'near', kind, rated })
  })
  it('the least stars asked for', () => {
    expect(placeAsk('find a hospital near me with 4 stars')).toMatchObject({ min: 4 })
    expect(placeAsk('medical store near me above 4.5 rating')).toMatchObject({ min: 4.5 })
    expect(placeAsk('hospital near me within 5 km')).toMatchObject({ min: 0 })
  })
  it.each(['where am I', 'Where am I right now?', 'what is my location', 'tell me my exact location', 'my live location', 'what is this place', 'say my current location', 'nenu ekkada unnanu', 'నేను ఎక్కడ ఉన్నాను?', 'నా లొకేషన్ చెప్పు', 'where are we'])('%s: where', (u) => expect(placeAsk(u)).toEqual({ what: 'where' }))
  it('sending the location', () => expect(placeAsk('share my location')).toEqual({ what: 'where', share: true }))
  it.each(['I went to the hospital yesterday', 'when is my next doctor appointment', 'I was admitted in hospital last week', 'the doctor gave me tablets', 'call my doctor', 'what did the doctor say',
    'my son works in a hospital', 'should I go to a doctor', 'what medicines do I take today', 'where is my tablet', 'show my medical reports', 'I have pain near my stomach', 'my doctor appointment is tomorrow at the clinic', 'remind me to go to the hospital'])('%s: not a search', (u) => expect(placeAsk(u)).toBeNull())
})

describe('where am I', () => {
  it('says the address and how exact it is', async () => {
    expect((await ask('where am I')).text).toBe('You are at 14 Velankani Road, Electronic City, Bengaluru, Karnataka PIN 560 100. This is exact to about 8 metres.')
    expect(sent).toHaveLength(0)
  })
  it('asks the open map when the phone knows no address, and says so when nobody does', async () => {
    fake({ 'photon.komoot.io/reverse': { features: [{ properties: { street: 'Hosur Road', locality: 'Singasandra', city: 'Bengaluru', state: 'Karnataka', postcode: '560100' }, geometry: { coordinates: [0, 0] } }] } })
    expect((await ask('where am I', { phone: phone({ address: async () => null }) })).text).toMatch(/^You are at Hosur Road, Singasandra, Bengaluru, Karnataka/)
    fake({})
    expect((await ask('where am I', { online: false, phone: phone({ address: async () => null }) })).text).toMatch(/can't read its address without the internet\. This is exact to about 8 metres/)
  })
  it('the address does not go to Claude with the next question, and the search gets a rough position only', async () => {
    const r = await ask('where am I')
    const history: ChatTurn[] = [{ id: 'u', at: NOW.getTime() - 2000, role: 'user', text: 'where am I', lang: 'en' }, { id: 's', at: NOW.getTime() - 1000, role: 'sara', text: r.text, lang: 'en' }]
    const body = JSON.stringify(buildChatRequest(input('tell me about cholesterol', { history }), 'en').messages)
    expect(body).toContain('cholesterol')
    expect(body).not.toContain('Velankani')
    fake({ 'photon.komoot.io': { features: [] } })
    await ask('find a hospital near me')
    expect(sent[0].url).toContain('lat=12.845000&lon=77.660000')
  })
  it('never calls a rough position exact', async () => {
    const t = (await ask('where am I', { phone: phone({ locate: async () => ({ ...HERE, accuracy: 1800 }) }) })).text
    expect(t).toContain("I'm only sure to within 1.8 kilometres")
    expect(t).not.toContain('This is exact')
  })
  it('not sure of the spot: near the area, without a house number, and that line stays off the internet too', async () => {
    const t = (await ask('where am I', { phone: phone({ locate: async () => ({ ...HERE, accuracy: 200 }), address: async () => '12/4, Gandhi Nagar, Tirupati, Andhra Pradesh 517501, India' }) })).text
    expect(t).toMatch(/^You are near Gandhi Nagar, Tirupati, Andhra Pradesh PIN 517 501\. I'm only sure to within 200 metres/)
    expect(hideAddress(t)).not.toContain('Gandhi')
  })
  it.each([['no_permission', /Settings/], ['off', /switched off/], ['unavailable', /near a window/]])('%s: says what to do', async (error, re) => {
    expect((await ask('where am I', { phone: phone({ locate: async () => ({ error }) }) })).text).toMatch(re)
  })
  it('share my location opens the share window with a map link', async () => {
    const r = await ask('share my location')
    expect(r.actions).toEqual([{ type: 'share', text: expect.stringContaining('https://maps.google.com/?q=12.845200,77.660200') }])
    expect(r.end).toBe(true)
  })
})

describe('nearby, without a Maps key', () => {
  const list = osm(['Far Hospital', 12.87, 77.66], ['Kauvery Hospital', 12.849, 77.6602], ['Kauvery Hospital', 12.8491, 77.6602])
  it('names the nearest and offers the way; yes opens Google Maps', async () => {
    fake({ 'photon.komoot.io': list })
    const r = await ask('find a hospital near me')
    expect(r.text).toBe('Near you: Kauvery Hospital, 400 metres; Far Hospital, 2.8 kilometres. Shall I open the way to Kauvery Hospital?')
    expect(r.listenAgain).toBe(true)
    const yes = await then(r, 'yes')
    expect(url(yes)).toBe('https://www.google.com/maps/dir/?api=1&destination=12.849,77.6602')
    expect(yes.end).toBe(true)
    expect(url(await then(r, 'the second one'))).toContain('12.87,77.66')
    expect(url(await then(r, 'yes take me to the hospital'))).toContain('12.849')
    expect(url(await then(r, 'navigate to Far Hospital'))).toContain('12.87,77.66')
    expect((await then(r, 'no thank you')).actions).toEqual([])
    expect((await then(r, 'what medicines do I take today')).text).toContain('Amlodipine')
  })
  it('only far ones known: never sounds sure they are the nearest, and offers Google Maps; "the first one" still goes there', async () => {
    fake({ 'photon.komoot.io': osm(['Far Hospital', 12.87, 77.66]) })
    const r = await ask('nearest hospital')
    expect(r.text).toBe("Near you: Far Hospital, 2.8 kilometres. I don't know every place here, and I can't see their stars. Google Maps can. Shall I open the list with stars in Google Maps?")
    expect(url(await then(r, 'yes'))).toContain('/maps/search/')
    expect(url(await then(r, 'the first one'))).toContain('12.87,77.66')
  })
  it('asked for stars: says honestly that Google Maps has them, and opens that list', async () => {
    fake({ 'photon.komoot.io': list })
    const r = await ask('find a hospital near me by star ratings')
    expect(r.text).toContain("I can't see their stars")
    expect(r.text).not.toMatch(/\d(\.\d)? stars/)
    expect(url(await then(r, 'yes'))).toBe('https://www.google.com/maps/search/?api=1&query=best%20rated%20hospital%20near%20me')
    expect(url(await then(r, 'the first one'))).toContain('/dir/')
  })
  it('two shops with one name: the nearer one', async () => {
    fake({ 'photon.komoot.io': osm(['Apollo Pharmacy', 12.87, 77.66], ['Apollo Pharmacy', 12.849, 77.6602]) })
    expect((await ask('find a medical store near me')).text).toMatch(/^Near you: Apollo Pharmacy, 400 metres\./)
  })
  it('a medical shop the map calls a hospital is left out', async () => {
    fake({ 'photon.komoot.io': osm(['apollo medical shop', 12.8455, 77.6602], ['Pet Care Hospital', 12.8456, 77.6602], ['Kauvery Hospital', 12.849, 77.6602]) })
    expect((await ask('find a hospital near me')).text).toMatch(/^Near you: Kauvery Hospital, 400 metres\. /)
  })
  it('in Telugu', async () => {
    fake({ 'photon.komoot.io': osm(['Apollo Pharmacy', 12.849, 77.6602]) })
    const r = await ask('దగ్గర్లో మెడికల్ షాపు చూపించు')
    expect(r.text).toBe('దగ్గర్లో ఉన్న మెడికల్ షాపు: Apollo Pharmacy, 400 మీటర్లు దూరం. Apollo Pharmacy దారి గూగుల్ మ్యాప్స్‌లో చూపించమంటారా?')
    expect(url(await then(r, 'అవును'))).toContain('/dir/')
  })
  it('nothing found, no network, offline: never an invented place', async () => {
    fake({ 'photon.komoot.io': { features: [] } })
    expect((await ask('find a hospital near me')).text).toContain("I don't know a hospital near here")
    fake({})
    expect((await ask('find a hospital near me')).text).toContain("couldn't reach the map")
    expect((await ask('find a hospital near me', { online: false })).text).toContain('I need the internet')
  })
})

// What Balu said to her on 11 Dec 2026, 9 PM, and what people say in its place.
describe('she offered the list with stars', () => {
  const offer = async (u = 'Ishara is there any medical store near to me') => { fake({ 'photon.komoot.io': osm(['Apollo Pharmacy', 12.8825, 77.66]) }); return ask(u) }
  it.each(['show me', 'okay open it', 'yes show me', 'open it', 'show it', 'show me the list', 'open google maps', 'open', 'show', 'show me the nearer ones', 'చూపించు', 'చూపించండి', 'తెరువు', 'choopinchu', 'chupinchu', 'open cheyyi'])('"%s" opens it', async (u) => {
    const r = await then(await offer(), u)
    expect(url(r)).toContain('/maps/search/')
    expect(sent).toHaveLength(1) // no second search
  })
  it.each(['okay bye', 'ok bye', 'ok bye sara', 'okay thank you bye', 'bye', 'okay good night', 'ok stop', 'సరే బై', 'sare bye'])('"%s" is a goodbye, not a yes', async (u) => {
    const r = await then(await offer(), u)
    expect(r.actions).toEqual([])
    expect(r.end).toBe(true)
  })
  it('"show me my medicines" is something else', async () => expect(url(await then(await offer(), 'show me my medicines'))).toBe(''))
})

describe('"suggest one": one place and the way to it, not the list again', () => {
  it.each(['Ye can you suggest me one Medical Store', 'tell me one medical store', 'suggest a medical store', 'recommend one medical shop near me', 'ఒక మెడికల్ షాపు చెప్పు', 'oka medical shop cheppu'])('%s', async (u) => {
    fake({ 'photon.komoot.io': osm(['Apollo Pharmacy', 12.8825, 77.66], ['MedPlus', 12.9, 77.66]) })
    const r = await ask(u)
    expect(r.text).toContain('Apollo Pharmacy')
    expect(r.text).not.toContain('MedPlus')
    expect(r.text).toMatch(/Shall I open the way to Apollo Pharmacy\?$|Apollo Pharmacy దారి గూగుల్ మ్యాప్స్‌లో చూపించమంటారా\?$/)
    expect(r.text).toMatch(/4\.1|nearer|దగ్గర/)
    expect(url(await then(r, 'yes'))).toContain('/dir/')
    expect(url(await then(r, 'show me'))).toContain('/dir/')
    expect(url(await then(r, 'is there a nearer one'))).toContain('/maps/search/')
  })
  it('a good one: no stars, so she does not call it good', async () => {
    fake({ 'photon.komoot.io': osm(['Apollo Pharmacy', 12.849, 77.6602], ['MedPlus', 12.85, 77.6602]) })
    const r = await ask('suggest me one good medical store')
    expect(r.text).toContain("I can't see their stars")
    expect(r.text).toMatch(/Shall I open the list with stars in Google Maps\?$/)
  })
  it('with a Maps key: the best one, with its stars', async () => {
    fake({ 'places.googleapis.com': { places: [g('Apollo Pharmacy', 4.6, 2100, 0.01, true), g('MedPlus', 4.1, 900, 0.002)] } })
    const r = await ask('suggest me one medical store', { phone: phone({ mapsKey: 'AIza-FAKE-test-key-000000' }) })
    expect(r.text).toBe('On Google Maps the best rated medical store near you is Apollo Pharmacy, 4.6 stars from 2,100 reviews, 1.1 kilometres away, open now. Shall I open the way to Apollo Pharmacy?')
  })
  it.each(['one doctor told me to walk', 'ఒక డాక్టర్ చెప్పారు', 'suggest a medical test', 'tell me one thing about the medical report'])('%s: not a search', (u) => expect(placeAsk(u)).toBeNull())
})

describe('nearby, with a Maps key', () => {
  const o = { phone: phone({ mapsKey: 'AIza-FAKE-test-key-000000' }) }
  it('puts the best rated first that enough people agree on, with stars, reviews and distance', async () => {
    fake({ 'places.googleapis.com': { places: [g('Tiny Clinic', 5, 2, 0.001), g('Good Hospital', 4.6, 2100, 0.01, true), g('Okay Hospital', 3.9, 900, 0.002), g('Closed Hospital', 4.9, 5000, 0.002, false)] } })
    const r = await ask('find hospitals near me by star ratings', o)
    expect(r.text).toMatch(/^On Google Maps the best rated hospital near you is Good Hospital, 4\.6 stars from 2,100 reviews, 1\.1 kilometres away, open now\. Next is /)
    expect(r.text).toMatch(/Shall I open the way to Good Hospital\?$/)
    expect(url(await then(r, 'yes please', o))).toBe('https://www.google.com/maps/dir/?api=1&destination=Good%20Hospital&destination_place_id=id-GoodHospital')
    expect(new Headers(sent[0].init!.headers).get('X-Goog-Api-Key')).toBe('AIza-FAKE-test-key-000000')
    expect(sent[0].url).not.toContain('AIza') // a key never goes into an address
  })
  it('filters by the stars asked for, and says when none has them', async () => {
    fake({ 'places.googleapis.com': { places: [g('Good Hospital', 4.6, 2100, 0.01), g('Okay Hospital', 3.9, 900, 0.002)] } })
    const r = await ask('hospital near me with 4 stars', o)
    expect(r.text).not.toContain('Okay Hospital')
    expect((await ask('hospital near me above 4.8 stars', o)).text).toMatch(/^No hospital near you has 4\.8 stars or more\./)
  })
  it('"nearest" means nearest', async () => {
    fake({ 'places.googleapis.com': { places: [g('Good Hospital', 4.6, 2100, 0.01), g('Okay Hospital', 3.9, 900, 0.002)] } })
    expect((await ask('nearest hospital', o)).text).toMatch(/^On Google Maps the nearest hospital is Okay Hospital/)
  })
  it('a refused key or no star numbers: the open map answers, and no rating is made up', async () => {
    fake({ 'places.googleapis.com': 403, 'photon.komoot.io': osm(['Kauvery Hospital', 12.849, 77.6602]) })
    expect((await ask('find hospitals near me by star ratings', o)).text).toContain("Near you: Kauvery Hospital, 400 metres. I don't know every place here, and I can't see their stars")
    fake({ 'places.googleapis.com': { places: [g('Good Hospital', undefined, undefined, 0.01)] } })
    expect((await ask('find hospitals near me by star ratings', o)).text).toContain("Near you: Good Hospital, 1.1 kilometres. I don't know every place here, and I can't see")
  })
})

// His two sentences with the key set, 11 Dec 2026, 10:30 PM: she named three each time.
describe('one means one, with a Maps key', () => {
  const o = { phone: phone({ mapsKey: 'AIza-FAKE-test-key-000000' }) }
  const aster = { ...g('Aster Narayanadri Hospital - Multispeciality Hospital in Tirupati', 4.9, 18933, 0.02, true), internationalPhoneNumber: '+91 90000 00077' }
  const many = { places: [aster, g('The Family Tree Hospital', 4.9, 2651, 0.02, true), g('Om Supatham Hospital', 4.8, 619, 0.03, true)] }
  const bodyOf = (i = 0) => JSON.parse(String(sent[i].init!.body)) as { textQuery: string; locationBias?: unknown }
  it('hisara suggest me a best medical store near me', async () => {
    fake({ 'places.googleapis.com': { places: [g('Mega Medicals', 4.9, 706, 0.01, true), g('Mega Medicals & Surgicals', 4.6, 1299, 0.03, true)] } })
    const r = await ask('hisara suggest me a best medical store near me', o)
    expect(r.text).toBe('On Google Maps the best rated medical store near you is Mega Medicals, 4.9 stars from 706 reviews, 1.1 kilometres away, open now. Shall I open the way to Mega Medicals?')
  })
  it('I want to check full body checkup so suggest me one Hospital only in Tirupati', async () => {
    fake({ 'places.googleapis.com': many })
    const r = await ask('I want to check full body checkup so suggest me one Hospital only in Tirupati', o)
    expect(r.text).toMatch(/^On Google Maps the best rated hospital in Tirupati for a full body checkup is Aster Narayanadri Hospital, 4\.9 stars from 18,933 reviews, 2\.2 kilometres away, open now\./)
    expect(r.text).not.toMatch(/Family Tree|Supatham|Multispeciality/)
    expect(r.text).toMatch(/Shall I open the phone with their number\?$/)
    expect(bodyOf().textQuery).toBe('full body checkup hospital in Tirupati')
    expect(new Headers(sent[0].init!.headers).get('X-Goog-FieldMask')).toContain('places.internationalPhoneNumber')
  })
  it('a hospital in another town: searched there, not around here', async () => {
    fake({ 'places.googleapis.com': { places: [g('Good Hospital', 4.6, 2100, 2.5)] } })
    const r = await ask('best hospital in Hyderabad', o)
    expect(r.text).toContain('the best rated hospital in Hyderabad is Good Hospital')
    expect(bodyOf().locationBias).toBeUndefined()
    fake({})
    const none = await ask('best hospital in Hyderabad')
    expect(none.text).toMatch(/Google Maps.*in Hyderabad.*Shall I open the list with stars in Google Maps\?$/)
    expect(url(await then(none, 'yes'))).toContain(encodeURIComponent('best rated hospital in Hyderabad'))
  })
  it.each(['suggest a hospital for pain in chest', 'find a hospital near me in this area', 'show me a hospital in the city'])('%s: no town', (u) => expect(placeAsk(u)?.what === 'near' && (placeAsk(u) as { town?: string }).town).toBeFalsy())

  describe('booking: she opens the phone, the person presses Call', () => {
    const dial = (r: BrainReply) => { const a = r.actions[0]; return a?.type === 'dial' ? a.phone : '' }
    it.each(['book an appointment in a hospital', 'book me a hospital appointment', 'I want to book a full body checkup', 'book an appointment with a skin doctor', 'hospital appointment book cheyyi', 'హాస్పిటల్ అపాయింట్‌మెంట్ బుక్ చెయ్యి'])('%s', async (u) => {
      fake({ 'places.googleapis.com': many })
      const r = await ask(u, o)
      expect(r.text).toContain('Aster Narayanadri Hospital')
      expect(r.text).not.toContain('Family Tree')
      expect(r.text).toMatch(/can't book|బుక్ చేయలేను/)
      expect(r.actions).toEqual([])
      const yes = await then(r, 'yes', o)
      expect(dial(yes)).toBe('+919000000077')
      expect(yes.text).toMatch(/press call|కాల్ నొక్క/i)
      expect((await then(r, 'no', o)).actions).toEqual([])
      expect((await then(r, 'okay bye', o)).actions).toEqual([])
      expect(url(await then(r, 'show me the way', o))).toContain('/dir/')
    })
    it.each(['call them', 'call the hospital', 'give me their phone number', 'book an appointment there', 'వాళ్ళకి ఫోన్ చెయ్యి'])('after any place: "%s"', async (u) => {
      fake({ 'places.googleapis.com': many })
      expect(dial(await then(await ask('best hospital near me', o), u, o))).toBe('+919000000077')
    })
    it.each(['call Ravi', 'call my son', 'call 112', 'help me'])('"%s" is for somebody else', async (u) => {
      fake({ 'places.googleapis.com': many })
      expect(dial(await then(await ask('best hospital near me', o), u, o))).toBe('')
    })
    it('after the call she saves the day and time they gave', async () => {
      fake({ 'places.googleapis.com': many })
      const yes = await then(await ask('book an appointment in a hospital', o), 'yes', o)
      const day = await then(yes, 'Monday', o)
      expect(day.text).toMatch(/^Okay, with Aster Narayanadri Hospital on Monday\. What time is the appointment\?$/)
      const line = (id: string, role: 'user' | 'sara', text: string): ChatTurn => ({ id, at: NOW.getTime() - 1000, role, text, lang: 'en' })
      const done = await ask('10 am', { ...o, history: [line('1', 'user', 'yes'), line('2', 'sara', yes.text), line('3', 'user', 'Monday'), line('4', 'sara', day.text)] })
      expect(done.actions).toMatchObject([{ type: 'appointment.add', appointment: { doctor: 'Aster Narayanadri Hospital', at: expect.stringMatching(/T10:00$/) } }])
      const te = await then(await then(await ask('హాస్పిటల్ అపాయింట్‌మెంట్ బుక్ చెయ్యి', o), 'అవును', o), 'సోమవారం ఉదయం 10 గంటలకు', o)
      expect(te.actions).toMatchObject([{ type: 'appointment.add', appointment: { doctor: 'Aster Narayanadri Hospital', at: expect.stringMatching(/T10:00$/) } }])
      for (const u of ['my stomach hurts', 'what is my next medicine', 'thank you']) expect((await then(yes, u, o)).actions.map((x) => x.type)).not.toContain('appointment.add')
    })
    it('"Which doctor?" answered with "any good doctor": she finds one, no "Dr. Any"', async () => {
      fake({ 'places.googleapis.com': many })
      const which = await ask('book a doctor appointment', o)
      expect(which.text).toMatch(/Which doctor is the appointment with\?$/)
      for (const u of ['any good doctor', 'any doctor', "I don't know", 'you suggest one']) {
        const r = await then(which, u, o)
        expect(r.text).toMatch(/Shall I open the phone with their number\?$/)
        expect(r.actions).toEqual([])
      }
    })
    it.each(['I want to book a full body checkup', 'book an appointment in a hospital', 'book a dentist appointment'])('without a key she says that she has no number: %s', async (u) => {
      fake({ 'photon.komoot.io': osm(['Kauvery Hospital', 12.849, 77.6602]) })
      const r = await ask(u)
      expect(r.text).toContain("I can't book it myself, and I don't have their phone number.")
      expect(url(await then(r, 'yes'))).toContain('google.com/maps/search')
    })
    it.each([['tirupati lo manchi hospital cheppu', 'hospital'], ['ఫుల్ బాడీ చెకప్ కి హాస్పిటల్ చూపించు', 'hospital'], ['book blood test appointment', 'lab'], ['book an appointment with a skin doctor tomorrow', 'clinic']])('%s', (u, kind) => expect(placeAsk(u)).toMatchObject({ what: 'near', kind }))
    it.each(['is a full body checkup needed every year', 'my blood test was normal', 'I booked a hospital appointment', 'my hospital appointment is on Monday', 'add dentist appointment on Monday at 5 pm', 'my doctor in Hyderabad said I have sugar'])('no search: %s', (u) => expect(placeAsk(u)).toBeNull())
    it('no number known: Google Maps shows it', async () => {
      fake({ 'photon.komoot.io': osm(['Kauvery Hospital', 12.849, 77.6602]) })
      const r = await then(await ask('find a hospital near me'), 'call them')
      expect(r.text).toContain("I don't have the phone number of Kauvery Hospital")
      expect(url(r)).toContain('Kauvery%20Hospital')
    })
    it('a named doctor with a day stays a visit in her list', async () => {
      const r = await ask('Book an appointment with Dr. Rao on Friday at 5 pm', o)
      expect(r.actions[0]).toMatchObject({ type: 'appointment.add' })
      expect(sent).toHaveLength(0)
    })
    it('a doctor whose number she has: she offers to call him', async () => {
      const r = await ask('Book an appointment with Dr. Ramesh Kumar on Friday at 5 pm', o)
      expect(r.actions[0]).toMatchObject({ type: 'appointment.add' })
      expect(r.text).toMatch(/The clinic does not know yet\. Shall I call Dr\. Ramesh Kumar\?$/)
      expect((await then(r, 'yes', o)).actions).toEqual([{ type: 'contact.call', contactId: 'c-doc' }])
    })
  })
})

describe('emergencies stay first', () => {
  it.each(['take me to a hospital, I have chest pain', 'where is the nearest hospital it is an emergency'])('%s', async (u) => expect((await ask(u)).source).toBe('emergency'))
  it('a quick hospital: 112 is said first', async () => {
    fake({ 'photon.komoot.io': osm(['Kauvery Hospital', 12.849, 77.6602]) })
    expect((await ask('I need a hospital near me urgently')).text).toMatch(/^If someone is in danger, call 112 first\./)
  })
})

describe('Claude understood what the rules did not', () => {
  it('the app looks it up and speaks, not the AI', async () => {
    fake({ 'photon.komoot.io': osm(['Kauvery Hospital', 12.849, 77.6602]) })
    transport.fetch = async () => new Response(JSON.stringify({
      id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'tool_use', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
      content: [{ type: 'text', text: 'Apollo has 5 stars.' }, { type: 'tool_use', id: 't', name: 'find_nearby', input: { kind: 'hospital', speciality: '', rated: false, min_stars: 0 } }],
    }), { status: 200, headers: { 'content-type': 'application/json' } })
    const r = await ask('my mother needs somebody to look at her wound, some place around', { aiKey: 'sk-ant-FAKE-test-key-0000000000', state: demoState() })
    expect(r.text).toBe('Near you: Kauvery Hospital, 400 metres. Shall I open the way to Kauvery Hospital?')
  })
})

it('small helpers', () => {
  expect(far(30, 'en')).toBe('50 metres')
  expect(far(1010, 'en')).toBe('1 kilometre')
  expect(far(12_400, 'te')).toBe('12 కిలోమీటర్లు')
  expect(trust({ stars: 5, reviews: 2 })).toBeLessThan(trust({ stars: 4.6, reviews: 2000 }))
  expect(tidyAddress('Door 4, MG Road, Tirupati, Andhra Pradesh 517501, India')).toBe('Door 4, MG Road, Tirupati, Andhra Pradesh PIN 517 501')
  expect(tidyAddress('1/2, RAMPURAM, Rampuram, Tirupati')).toBe('1/2, Rampuram, Tirupati')
})
