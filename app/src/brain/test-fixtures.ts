// Shared test data for the brain tests: the demo household (fictional numbers), at a fixed time. Not a test file.
import type { AppState, BrainInput, ChatTurn } from '../core/types'

/** Tuesday 8 December 2026, 9:00 in the morning (local time). */
export const NOW = new Date(2026, 11, 8, 9, 0)

export function demoState(): AppState {
  return {
    version: 1,
    profile: {
      name: 'Lakshmi', age: 68, sex: 'female', bloodGroup: 'B+', conditions: ['High blood pressure', 'Type 2 diabetes'], allergies: ['Penicillin'],
      address: 'Door 12-4, Gandhi Road, Tirupati', language: 'en', onboarded: true,
    },
    contacts: [
      { id: 'c-padma', name: 'Padma', relation: 'Next-door neighbour', phone: '+91 90000 00001', role: 'neighbour', missedDoseAlerts: false, shareUpdates: false },
      { id: 'c-ravi', name: 'Ravi', relation: 'Son · Bengaluru', phone: '+91 90000 00002', role: 'family', missedDoseAlerts: true, shareUpdates: true },
      { id: 'c-anjali', name: 'Anjali', relation: 'Daughter · Hyderabad', phone: '+91 90000 00003', role: 'family', missedDoseAlerts: true, shareUpdates: true },
      { id: 'c-doc', name: 'Dr. Ramesh Kumar', relation: 'Physician · SVIMS', phone: '+91 90000 00004', role: 'doctor', missedDoseAlerts: false, shareUpdates: false },
    ],
    emergencyOrder: ['c-padma', 'c-ravi', 'c-anjali'],
    medicines: [
      { id: 'm-aml', name: 'Amlodipine', strength: '5 mg', dose: '1 tablet', times: ['08:00'], withFood: 'after', startDate: '2026-12-01', endDate: '2027-02-28', active: true },
      { id: 'm-met', name: 'Metformin', strength: '500 mg', dose: '1 tablet', times: ['08:30', '20:30'], withFood: 'after', startDate: '2026-12-01', endDate: '2027-02-28', active: true },
      { id: 'm-ato', name: 'Atorvastatin', strength: '10 mg', dose: '1 tablet', times: ['21:30'], withFood: 'any', instructions: 'At night', startDate: '2026-12-01', active: true },
    ],
    doseLog: [],
    missed: [],
    plans: [],
    appointments: [
      { id: 'a-ramesh', doctor: 'Dr. Ramesh Kumar', specialty: 'General physician', place: 'SVIMS, Tirupati', at: '2026-12-13T10:30', notes: 'Bring BP diary and sugar report' },
      { id: 'a-sunitha', doctor: 'Dr. Sunitha Reddy', specialty: 'Eye check-up', place: 'LV Prasad Eye Institute', at: '2026-12-27T16:00' },
    ],
    reminders: [],
    checkIns: [{ id: 'k1', at: NOW.getTime() - 86_400_000, feeling: 4, symptoms: [] }],
    water: { '2026-12-08': 3 },
    meals: [],
    records: [],
    memory: [{ id: 'mem1', at: NOW.getTime(), text: 'Prefers to be reminded in a soft voice', source: 'user' }],
    chat: [],
    settings: { aiEnabled: true, memoryConsent: true, emergencyMode: 'simulation', nightGuideAuto: true, textScale: 1, waterGoal: 8, speechRate: 0.95, handsFree: true },
  }
}

/** Chat turns a minute apart, ending just before NOW. */
export function turns(...lines: ['user' | 'sara', string][]): ChatTurn[] {
  return lines.map(([role, text], i) => ({ id: `t${i}`, at: NOW.getTime() - (lines.length - i) * 30_000, role, text, lang: 'en' }))
}

export function input(utterance: string, o: Partial<Omit<BrainInput, 'utterance'>> = {}): BrainInput {
  return { utterance, state: o.state ?? demoState(), history: o.history ?? [], now: o.now ?? NOW, online: o.online ?? false, aiKey: o.aiKey ?? null }
}
