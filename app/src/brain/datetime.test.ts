import { describe, expect, it } from 'vitest'
import { addDays, dayGone, parseWhen, spokenDate, spokenTime } from './datetime'

// Monday 7 December 2026, 9:00 in the morning (local time).
const NOW = new Date(2026, 11, 7, 9, 0)

describe('parseWhen', () => {
  const cases: [string, string | undefined, string | undefined][] = [
    ['tomorrow at 10', '2026-12-08', '10:00'],
    ['next Tuesday 4 pm', '2026-12-08', '16:00'],
    ['next Monday at 9 am', '2026-12-14', '09:00'],
    ['on Monday', '2026-12-14', undefined],
    ['this Monday at 5 in the evening', '2026-12-07', '17:00'],
    ['on 12th December at 11 am', '2026-12-12', '11:00'],
    ['December 20 at 3:30 pm', '2026-12-20', '15:30'],
    ['on 3rd January at 10', '2027-01-03', '10:00'],
    ['on the 15th at 2', '2026-12-15', '14:00'],
    ['15/12 at 10.30', '2026-12-15', '10:30'],
    ['day after tomorrow at half past 4', '2026-12-09', '16:30'],
    ['in 3 days at 11', '2026-12-10', '11:00'],
    ['today at 6 in the evening', '2026-12-07', '18:00'],
    ['tonight at 8', '2026-12-07', '20:00'],
    ['tomorrow morning at 8', '2026-12-08', '08:00'],
    ['tomorrow evening 7', '2026-12-08', '19:00'],
    ['at 10 tomorrow', '2026-12-08', '10:00'],
    ['Friday 10 o\'clock', '2026-12-11', '10:00'],
    ['రేపు ఉదయం 10 గంటలకు', '2026-12-08', '10:00'],
    ['ఎల్లుండి సాయంత్రం 5 గంటలకు', '2026-12-09', '17:00'],
    ['వచ్చే మంగళవారం మధ్యాహ్నం 3 గంటలకు', '2026-12-08', '15:00'],
    ['డిసెంబర్ 12న ఉదయం 11 గంటలకు', '2026-12-12', '11:00'],
    ['రేపు పదిన్నరకు', '2026-12-08', '10:30'],
    ['repu udayam 10 gantalaku', '2026-12-08', '10:00'],
    ['repu saayantram 5 ki', '2026-12-08', '17:00'],
    ['guruvaram 11 gantalaku', '2026-12-10', '11:00'],
    ['add appointment with Dr Rao', undefined, undefined],
    ['my BP is 120/80', undefined, undefined],
    ['I am free tomorrow at 4', '2026-12-08', '16:00'],
    // Bugs found in review (8 Dec 2026)
    ['tomorrow at quarter to 1', '2026-12-08', '12:45'],
    ['good morning, tomorrow at 4', '2026-12-08', '16:00'],
    ['my appointment is on December 20. at 10', '2026-12-20', '10:00'],
    ['repu padakondu gantalaku', '2026-12-08', '11:00'],
    ['in 2-3 days', undefined, undefined],
    ['tomorrow at 2 amma', '2026-12-08', '14:00'],
    ['after 2 days at 10', '2026-12-09', '10:00'],
    ['రెండు రోజుల్లో 10 గంటలకు', '2026-12-09', '10:00'],
  ]
  it.each(cases)('%s', (text, date, time) => {
    const w = parseWhen(text, NOW)
    expect({ date: w.date, time: w.time }).toEqual({ date, time })
  })

  it('takes a lone number as the hour only when answering "What time?"', () => {
    expect(parseWhen('10', NOW).time).toBeUndefined()
    expect(parseWhen('10', NOW, { bareHour: true }).time).toBe('10:00')
    expect(parseWhen('4', NOW, { bareHour: true }).time).toBe('16:00')
    expect(parseWhen('పది', NOW, { bareHour: true }).time).toBe('10:00')
    expect(parseWhen('7', NOW, { bareHour: true, part: 'evening' }).time).toBe('19:00')
  })

  it('remembers the part of the day when no clock time is given', () => {
    expect(parseWhen('tomorrow morning', NOW)).toEqual({ date: '2026-12-08', part: 'morning' })
  })
})

describe('spoken times and dates', () => {
  it('speaks times naturally', () => {
    expect(spokenTime('08:00', 'en')).toBe('8 in the morning')
    expect(spokenTime('14:30', 'en')).toBe('2:30 in the afternoon')
    expect(spokenTime('18:00', 'en')).toBe('6 in the evening')
    expect(spokenTime('21:00', 'en')).toBe('9 at night')
    expect(spokenTime('12:00', 'en')).toBe('12 noon')
    expect(spokenTime('08:00', 'te')).toBe('ఉదయం 8 గంటలకు')
    expect(spokenTime('20:00', 'te')).toBe('రాత్రి 8 గంటలకు')
  })
  it('speaks dates relative to today', () => {
    expect(spokenDate('2026-12-07', NOW, 'en')).toBe('today')
    expect(spokenDate('2026-12-08', NOW, 'en')).toBe('tomorrow')
    expect(spokenDate('2026-12-10', NOW, 'en')).toBe('on Thursday')
    expect(spokenDate('2026-12-25', NOW, 'en')).toBe('on 25 December')
    expect(spokenDate('2027-01-02', NOW, 'en')).toBe('on 2 January 2027')
    expect(spokenDate('2026-12-08', NOW, 'te')).toBe('రేపు')
    expect(spokenDate('2026-12-25', NOW, 'te')).toBe('డిసెంబర్ 25న')
  })
  it('a day gone by: over the new year, after midnight, and never a day to come', () => {
    const jan = new Date(2027, 0, 3, 9, 0)
    expect(dayGone('on 30th December', jan)).toBe('2026-12-30')
    expect(dayGone('on the 28th', jan)).toBe('2026-12-28')
    expect(dayGone('last night', new Date(2027, 0, 1, 0, 30))).toBe('2026-12-31')
    expect(dayGone('on 5th March', jan)).toBe('unclear')
    for (const none of ['today', 'this morning', 'at 8', '1/2 tablet', 'my BP is 120/80', 'నిన్ను అడుగుతున్నాను', 'ఈరోజు']) expect(dayGone(none, jan), none).toBeNull()
  })
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  })
})
