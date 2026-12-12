// Tiny router: a stack of screens. Android Back pops it (window.saraBack).
import { useSyncExternalStore } from 'react'
import { setCanGoBack } from '../native/bridge'
import { grow } from './grow'
import { getState } from './store'
import type { Route } from './types'

export interface Screen { route: Route | 'plan-confirm' | 'plan-add' | 'record-view' | 'onboarding'; params?: Record<string, string>; /** how far down it was when another screen opened over it */ y?: number }
/** The screens with the bar. Whoever takes no medicine has Reminders there: no pill on every page for a student. */
export const takesMedicines = () => getState().medicines.some(m => m.active)
export const isTab = (route: string) => ['home', takesMedicines() ? 'meds' : 'appointments', 'family', 'profile'].includes(route)

let stack: Screen[] = [{ route: 'home' }]
const listeners = new Set<() => void>()
// The phone handles Back itself while Sara has nothing to go back to, so it can show its own back-to-home preview.
const syncBack = () => setCanGoBack(stack.length > 1 || !!backGuard || hold)
const emit = () => { syncBack(); listeners.forEach(l => l()) }

export function useNav() {
  return useSyncExternalStore(l => { listeners.add(l); return () => listeners.delete(l) }, () => stack)
}
export const current = () => stack[stack.length - 1]
/** How many screens are open on top of each other: more than before means a new one was opened, not this one closed. */
export const depth = () => stack.length

export function go(route: Screen['route'], params?: Record<string, string>) {
  const top = current()
  if (top.route === route && JSON.stringify(top.params) === JSON.stringify(params)) return
  // Tabs reset the stack so Back from a tab goes Home, never deep into history.
  if (isTab(route)) stack = route === 'home' ? [{ route }] : [{ route: 'home' }, { route, params }]
  else stack = [...stack.slice(0, -1), { ...top, y: window.scrollY }, { route, params }]
  emit()
}

export function replace(route: Screen['route'], params?: Record<string, string>) {
  stack = [...stack.slice(0, -1), { route, params }]
  emit()
}

let backGuard: (() => boolean) | null = null
let hold = false
/** While an emergency runs Sara keeps the Back key herself, so the phone can never close her in the middle of getting help. */
export function holdBack(on: boolean) { if (hold !== on) { hold = on; syncBack() } }
/** A screen (e.g. an open sheet) can claim the Back key first. */
export function setBackGuard(fn: (() => boolean) | null) { backGuard = fn; syncBack() }

export function back(): boolean {
  if (backGuard && backGuard()) return true
  if (stack.length <= 1) return false
  const from = current()
  // Checked again when it runs: the shrink starts a frame later, and a screen opened in that frame (an emergency) must stay.
  const pop = () => { if (current() === from) { stack = stack.slice(0, -1); emit() } }
  // The voice screen shrinks back into the microphone in the bar under it.
  if (from.route === 'talk' && isTab(stack[stack.length - 2].route)) grow(pop)
  else pop()
  return true
}

;(window as unknown as { saraBack: () => boolean }).saraBack = back
syncBack()
