import { describe, expect, test } from 'vitest'
import { generatePlan } from '../src/lib/planner'
import { HARD_SETS, LEVELS, fatigueSets } from '../src/lib/science'
import { MIXES, NOW, loadOf, training } from './helpers'

describe('auto-plan, every type mix × level × days', () => {
  const each = (fn) => MIXES.forEach((types) => LEVELS.forEach((level) => [3, 4, 5, 6].forEach((daysPerWeek) => {
    fn(generatePlan({ types, level, daysPerWeek, start: new Date(NOW) }), { types, level, daysPerWeek, at: `${types}/${level}/${daysPerWeek}` })
  })))
  test('top-ups never create back-to-back hard days for a muscle', () => {
    each((plan, { at }) => {
      const list = training(plan)
      list.slice(1).forEach((b, i) => {
        const a = list[i]
        if (b.day - a.day !== 1 || !(a.extras || b.extras)) return
        const [fa, fb, fa0, fb0] = [loadOf(a), loadOf(b), loadOf({ ...a, extras: [] }), loadOf({ ...b, extras: [] })].map(fatigueSets)
        Object.keys(fa).filter((m) => fa[m] >= HARD_SETS && (fb[m] || 0) >= HARD_SETS).forEach((m) => expect(fa0[m] >= HARD_SETS && fb0[m] >= HARD_SETS, `${at} ${a.workoutId}→${b.workoutId} ${m}`).toBe(true))
      })
    })
  }, 120000)
})

