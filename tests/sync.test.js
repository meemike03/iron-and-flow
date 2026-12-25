import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { mergeData, mergeForUser } from '../src/lib/merge'
import { clearSession, readSession, saveSession } from '../src/lib/session'

const data = (name, extra = {}) => ({
  profile: { name, onboarded: true, updatedAt: 1 }, scheduledWorkouts: {}, completedHistory: [{ id: `h-${name}`, date: '2026-12-01' }],
  customWorkouts: [], userStreak: { current: 1, best: 1, lastWorkoutDate: '2026-12-01' }, deletedIds: [], resetAt: 0, personalRecords: {}, exerciseNotes: {}, ...extra,
})
const empty = data('', { profile: { name: '', onboarded: false }, completedHistory: [], userStreak: { current: 0, best: 0, lastWorkoutDate: null } })
const ids = (d) => d.completedHistory.map((h) => h.id).sort()

describe('whose data gets merged', () => {
  test("another account's data on this device is never merged", () => {
    const fresh = mergeForUser({ local: data('ann'), remote: undefined, owner: 'ann', userId: 'bob', empty })
    expect(ids(fresh)).toEqual([])
    expect(fresh.profile.name).toBe('')
    expect(ids(mergeForUser({ local: data('ann'), remote: data('bob'), owner: 'ann', userId: 'bob', empty }))).toEqual(['h-bob'])
    const wiped = { ...empty, resetAt: 50 }
    expect(mergeForUser({ local: data('ann'), remote: wiped, owner: 'ann', userId: 'bob', empty }).profile.name).toBe('')
  })
  test("a guest's data joins the account they log in to, even one that was reset before", () => {
    expect(ids(mergeForUser({ local: data('guest'), remote: undefined, owner: null, userId: 'bob', empty }))).toEqual(['h-guest'])
    expect(ids(mergeForUser({ local: data('guest'), remote: data('bob', { resetAt: 50 }), owner: null, userId: 'bob', empty }))).toEqual(['h-bob', 'h-guest'])
  })
  test('the same account merges both sides', () => {
    expect(ids(mergeForUser({ local: data('a'), remote: data('b'), owner: 'x', userId: 'x', empty }))).toEqual(['h-a', 'h-b'])
  })
})

describe('reset all data', () => {
  test('beats the older cloud copy and other devices', () => {
    const reset = { ...empty, resetAt: 100 }
    const cloud = mergeData(reset, data('old'))
    expect(ids(cloud)).toEqual([])
    expect(cloud.profile.onboarded).toBe(false)
    const otherDevice = mergeData(data('old'), cloud)
    expect(ids(otherDevice)).toEqual([])
    expect(otherDevice.resetAt).toBe(100)
    expect(otherDevice.profile.name).toBe('')
  })
  test('new workouts after a reset sync normally', () => {
    expect(ids(mergeData(data('new', { resetAt: 100 }), data('phone', { resetAt: 100 })))).toEqual(['h-new', 'h-phone'])
  })
})

describe('workout in progress', () => {
  beforeEach(() => {
    const m = new Map()
    vi.stubGlobal('localStorage', { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) })
    vi.useFakeTimers({ now: 1e12 })
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
  const session = { stage: 'active', workout: { title: 'Push', exercises: [] }, exercises: [{ name: 'Push-Up', sets: [{ done: true }] }], startedAt: 1e12 - 60e3, duration: 0 }

  test('comes back after a reload, and is gone once cleared', () => {
    saveSession(session)
    expect(readSession()).toMatchObject(session)
    clearSession()
    expect(readSession()).toBeNull()
  })
  test("time away doesn't count as training time", () => {
    saveSession(session)
    expect(readSession(1e12 + 3600e3).startedAt).toBe(session.startedAt + 3600e3)
  })
  test('old or damaged sessions are ignored', () => {
    saveSession(session)
    expect(readSession(1e12 + 25 * 3600e3)).toBeNull()
    localStorage.setItem('ironflow:activeSession', '{"stage":"active"}')
    expect(readSession()).toBeNull()
    localStorage.setItem('ironflow:activeSession', '{oops')
    expect(readSession()).toBeNull()
  })
})
