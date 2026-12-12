import { afterEach, expect, test, vi } from 'vitest'
import { grow, growing } from './grow'

afterEach(() => vi.unstubAllGlobals())

// Opening and leaving the voice screen must never depend on the animation.
test('changes the screen at once in a browser without view transitions', () => {
  vi.stubGlobal('document', {})
  const change = vi.fn()
  grow(change)
  expect(change).toHaveBeenCalledOnce()
})

test('changes the screen at once when the person asked for reduced motion', () => {
  const startViewTransition = vi.fn()
  vi.stubGlobal('document', { startViewTransition })
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const change = vi.fn()
  grow(change)
  expect(change).toHaveBeenCalledOnce()
  expect(startViewTransition).not.toHaveBeenCalled()
})

test('runs the change inside the transition and tidies up after it', async () => {
  const cls = new Set<string>()
  const classList = { add: (...c: string[]) => c.forEach(x => cls.add(x)), remove: (...c: string[]) => c.forEach(x => cls.delete(x)), toggle: (c: string, on: boolean) => { if (on) cls.add(c); else cls.delete(c) } }
  let finish = () => {}
  const startViewTransition = (update: () => void) => { update(); return { finished: new Promise<void>(r => { finish = r }) } }
  vi.stubGlobal('document', { documentElement: { classList }, startViewTransition, querySelector: () => null })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const change = vi.fn()
  grow(change)
  expect(change).toHaveBeenCalledOnce()
  expect([...cls]).toEqual(['vt', 'vt-back'])
  expect(growing()).toBe(true)
  finish()
  await new Promise(r => setTimeout(r))
  expect(cls.size).toBe(0)
  expect(growing()).toBe(false)
})
