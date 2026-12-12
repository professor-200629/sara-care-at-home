// A plan or report reading waiting for the person's confirmation. Lives only in memory: nothing is saved until they confirm.
import type { DraftPlan, TreatmentPlan } from './types'
import type { ReportReading } from '../brain'

// photo: the prescription itself, shown beside the reading so that it can be compared. It is never stored.
let plan: { draft: DraftPlan; source: TreatmentPlan['source']; photo?: Blob } | null = null
export const setDraftPlan = (draft: DraftPlan, source: TreatmentPlan['source'], photo?: Blob) => { plan = { draft, source, photo } }
export const getDraftPlan = () => plan
export const clearDraftPlan = () => { plan = null }

/** Something about a medicine is not read for sure, or is only Sara's suggestion: it must not become a reminder yet. */
export const unsettled = (d: DraftPlan) => d.medicines.length > 0 && (d.unclear.length > 0 || d.medicines.some(m => m.unsure?.length))

type DraftMed = DraftPlan['medicines'][number]
/** A medicine after the person corrected it: what they changed is settled, what they left still waits for their word.
 *  Another name is another medicine: what they said about the one already in the list is asked again. */
export const correctedMed = (was: DraftMed, now: DraftMed): DraftMed => ({
  ...now,
  replaces: now.name === was.name ? now.replaces : undefined,
  unsure: now.unsure?.filter(k => k === 'daily' || String(now[k] ?? '') === String(was[k] ?? '')),
})

export const emptyDraft = (): DraftPlan => ({ title: '', medicines: [], precautions: [], nutrition: [], routines: [], followUps: [], unclear: [] })

// The photo waits in memory with the reading: nothing is stored on the phone until the person saves.
// replaces: the record that was saved unread and gets its reading now.
let report: { reading: ReportReading; photo?: Blob; replaces?: string } | null = null
export const setDraftReport = (reading: ReportReading, photo?: Blob, replaces?: string) => { report = { reading, photo, replaces } }
export const dropDraftPhoto = () => { if (report) report = { ...report, photo: undefined } }
export const getDraftReport = () => report
export const clearDraftReport = () => { report = null }
