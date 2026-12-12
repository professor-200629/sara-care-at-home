// The "Hear Sara" link: what goes in comes out (English and Telugu), only in the fragment, and the page decodes it the same way.
import { describe, expect, it } from 'vitest'
import html from '../../../hear/index.html?raw'
import { HEAR_BASE, hearLink, readHear, type HearData } from './hear'

const at = Date.UTC(2026, 11, 12, 4, 11, 23) // 9:41 AM in India; seconds are dropped by the link
const atMin = Math.round(at / 60000) * 60000
const frag = (link: string) => link.slice(HEAR_BASE.length)
const b64 = (s: string | Uint8Array) =>
  '#' + btoa(String.fromCharCode(...(typeof s === 'string' ? new TextEncoder().encode(s) : s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

// The decoder inside the page itself, cut out between its markers.
const pageRead = new Function(html.split('// decode:start')[1].split('// decode:end')[0] + '; return readHear')() as typeof readHear

const en: HearData = { name: 'Lakshmi', reason: 'Chest pain', at, lang: 'en', lat: 17.3850123, lon: 78.4866789, accuracy: 18.6, placeAt: at - 30000, address: '12 Gandhi Road, Hyderabad' }
const te: HearData = { name: 'లక్ష్మి', reason: 'ఛాతీ నొప్పి', at, lang: 'te', lat: 17.385, lon: 78.4867, accuracy: 25, placeAt: at, address: 'గాంధీ రోడ్, హైదరాబాద్' }
const longAddress = 'Flat 4B, Sri Sai Residency, Road Number 12, Near the Big Water Tank, Banjara Hills, Hyderabad 500034'

describe('hearLink and readHear', () => {
  it('keeps everything in the fragment, URL-safe and compact', () => {
    const link = hearLink(en)
    expect(link.startsWith(HEAR_BASE + '#')).toBe(true)
    expect(frag(link)).toMatch(/^#[A-Za-z0-9_-]+$/)
    expect(link).not.toContain('?')
    expect(link.length).toBeLessThan(250)
  })

  it('round trip in English', () => {
    expect(readHear(frag(hearLink(en)))).toEqual({ ...en, at: atMin, placeAt: atMin, lat: 17.38501, lon: 78.48668, accuracy: 19 })
  })

  it('round trip in Telugu', () => {
    expect(readHear(frag(hearLink(te)))).toEqual({ ...te, at: atMin, placeAt: atMin })
  })

  it('cuts a long address to about 80 characters at a word', () => {
    const d = readHear(frag(hearLink({ ...en, address: longAddress })))!
    expect(d.address!.length).toBeLessThanOrEqual(80)
    expect(d.address!.length).toBeGreaterThan(60)
    expect(longAddress.startsWith(d.address!)).toBe(true)
    expect(longAddress[d.address!.length]).toMatch(/[\s,]/)
  })

  it('without a position: no map, no accuracy, no place time', () => {
    const d = readHear(frag(hearLink({ ...en, lat: undefined, lon: undefined })))!
    expect(d).toEqual({ name: 'Lakshmi', reason: 'Chest pain', at: atMin, lang: 'en', address: '12 Gandhi Road, Hyderabad' })
  })

  it('an old position keeps its own time', () => {
    const d = readHear(frag(hearLink({ ...en, placeAt: at - 25 * 60000 })))!
    expect((d.at - d.placeAt!) / 60000).toBe(25)
  })

  it('a broken or empty fragment gives null', () => {
    for (const h of ['', '#', '#abc', '#!!!', b64('{"n":"","r":"x","t":1}'), b64('{"n":"A","r":"x"}'), b64('null'), b64('[1,2]'), b64(new Uint8Array([0xff, 0xfe, 0x22])), frag(hearLink(en)).slice(0, 40)])
      expect(readHear(h)).toBeNull()
  })

  it('the page decodes every link exactly like readHear', () => {
    const links = [en, te, { ...en, address: longAddress }, { ...en, lat: undefined, lon: undefined }, { ...te, placeAt: at - 25 * 60000 }].map(d => frag(hearLink(d)))
    for (const h of [...links, '', '#', '#abc', b64('null'), b64(new Uint8Array([0xff, 0xfe])), links[0].slice(0, 40)])
      expect(pageRead(h)).toEqual(readHear(h))
  })
})
