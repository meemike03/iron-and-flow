import { describe, expect, test } from 'vitest'
import { BUILT_IN_WORKOUTS } from '../src/data/workouts'
import { EXERCISE_MAP } from '../src/data/exercises'
import { DURATIONS, FOCUS_OPTIONS, generateQuick } from '../src/lib/quickgen'
import { dose, prescribe } from '../src/lib/prescribe'
import { LEVELS, hitsSore, soreMuscles } from '../src/lib/science'
import { estimateMinutes } from '../src/lib/utils'
import { BY_ID, NOW, log, lookup } from './helpers'

describe('dose by level and week', () => {
  const bench = EXERCISE_MAP['bench-press']
  test('sets rise with level and later weeks', () => {
    const sets = (level, week) => dose(bench, null, { level, week }).sets
    expect(LEVELS.map((l) => sets(l, 1))).toEqual([2, 3, 4])
    expect(LEVELS.map((l) => sets(l, 3))).toEqual([3, 4, 5])
  })
  test('week 2 adds reps before week 3 adds sets', () => {
    expect(dose(bench, null, { week: 2 }).repsOrSeconds).toBeGreaterThan(dose(bench, null, { week: 1 }).repsOrSeconds)
    const pushUp = EXERCISE_MAP['push-up']
    LEVELS.forEach((level) => expect(dose(pushUp, null, { level, week: 2 }).repsOrSeconds).toBeGreaterThan(dose(pushUp, null, { level, week: 1 }).repsOrSeconds))
  })
  test('strength work rests at least 60 seconds, big lifts 90', () => {
    LEVELS.forEach((level) => {
      expect(dose(bench, null, { level }).restSeconds).toBeGreaterThanOrEqual(90)
      expect(dose(EXERCISE_MAP['db-curl'], null, { level }).restSeconds).toBeGreaterThanOrEqual(60)
    })
  })
  test('beginners get more rest than work in intervals', () => {
    const d = dose(EXERCISE_MAP['sprint-interval'], null, { level: 'Beginner' })
    expect(d.restSeconds).toBeGreaterThanOrEqual(d.repsOrSeconds * 2)
  })
})

describe('prescribe', () => {
  test('beginners get easier versions, never advanced exercises', () => {
    BUILT_IN_WORKOUTS.filter((w) => !['Warmup', 'Stretch'].includes(w.category) && w.difficulty !== 'Advanced').forEach((w) => {
      const out = prescribe(w, { level: 'Beginner' })
      expect(out.exercises.length, w.id).toBeGreaterThanOrEqual(2)
      out.exercises.forEach((x) => expect(EXERCISE_MAP[x.exerciseId].difficulty, `${w.id} ${x.exerciseId}`).not.toBe('Advanced'))
    })
  })
  test('sore muscles lose a set, others keep theirs', () => {
    const sore = soreMuscles([log(20, ['bench-press'])], NOW)
    const full = prescribe(BY_ID['wt-upper'], { level: 'Intermediate' })
    const eased = prescribe(BY_ID['wt-upper'], { level: 'Intermediate', sore })
    const sets = (w, id) => w.exercises.find((x) => x.exerciseId === id).sets
    expect(sets(eased, 'bench-press')).toBe(sets(full, 'bench-press') - 1)
    expect(sets(eased, 'barbell-row')).toBe(sets(full, 'barbell-row'))
  })
  test('custom exercises survive untouched', () => {
    const w = { id: 'c', title: 'c', category: 'Other', exercises: [{ custom: { id: 'custom-1', name: 'Sled', type: 'reps' }, sets: 3, repsOrSeconds: 9, restSeconds: 33 }] }
    expect(prescribe(w, {}).exercises[0]).toMatchObject({ sets: 3, repsOrSeconds: 9, restSeconds: 33 })
  })
})

describe('soreMuscles', () => {
  test('clears after 48 hours, or 72 after a Brutal session', () => {
    expect(soreMuscles([log(47, ['bench-press'])], NOW).Chest).toBeTruthy()
    expect(soreMuscles([log(49, ['bench-press'])], NOW).Chest).toBeFalsy()
    expect(soreMuscles([log(60, ['bench-press'], 4, { rating: 'brutal' })], NOW).Chest).toBeTruthy()
  })
  test('light work does not count', () => expect(soreMuscles([log(5, ['bench-press'], 2)], NOW)).toEqual({}))
  test('reads old logs that only saved names', () => {
    const h = log(5, ['bench-press']); delete h.exercises[0].exerciseId
    expect(soreMuscles([h], NOW).Chest).toBeTruthy()
  })
})

describe('quick generator', () => {
  const quick = (o) => generateQuick({ minutes: 45, equipment: ['None', 'Dumbbells', 'Pull-up Bar'], level: 'Intermediate', now: NOW, lookup, ...o })
  test('fits the time for every focus, level and length', () => {
    FOCUS_OPTIONS.forEach((focus) => LEVELS.forEach((level) => DURATIONS.forEach((minutes) => {
      const w = quick({ focus, level, minutes, equipment: ['None'], warmup: 'none', stretch: 'none' })
      const at = `${focus} ${level} ${minutes}`
      const got = estimateMinutes(w, lookup)
      expect(got, at).toBeLessThanOrEqual(minutes + 2)
      expect(got, at).toBeGreaterThanOrEqual(minutes * 0.75)
      expect(w.difficulty).toBe(level)
      w.exercises.forEach((x) => expect(LEVELS.indexOf(EXERCISE_MAP[x.exerciseId].difficulty), at).toBeLessThanOrEqual(LEVELS.indexOf(level)))
    })))
  })
  test('works around muscles trained yesterday', () => {
    const history = [log(20, ['bench-press', 'overhead-press'])]
    const sore = soreMuscles(history, NOW)
    for (let i = 0; i < 20; i++) {
      const w = quick({ history })
      expect(w.recoveryNote).toMatch(/^Working around/)
      w.exercises.forEach((x) => expect(hitsSore(EXERCISE_MAP[x.exerciseId], sore), x.exerciseId).toBe(false))
    }
  })
  test('keeps the chosen focus but goes lighter when it is all sore', () => {
    const w = quick({ focus: 'Lower Body', history: [log(20, ['barbell-back-squat', 'romanian-deadlift', 'glute-bridge', 'calf-raise'])] })
    expect(w.recoveryNote).toMatch(/lighter version/)
    expect(w.exercises.some((x) => EXERCISE_MAP[x.exerciseId].muscleGroup === 'Legs')).toBe(true)
  })
})
