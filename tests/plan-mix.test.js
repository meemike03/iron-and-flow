import { describe, expect, test } from 'vitest'
import { WORKOUT_TYPES, generatePlan } from '../src/lib/planner'
import { HARD_INTERVAL, HARD_PER_WEEK, LEVELS } from '../src/lib/science'
import { MIXES, NOW, TYPES, training } from './helpers'

describe('auto-plan, every type mix × level × days', () => {
  const each = (fn) => MIXES.forEach((types) => LEVELS.forEach((level) => [3, 4, 5, 6].forEach((daysPerWeek) => {
    fn(generatePlan({ types, level, daysPerWeek, start: new Date(NOW) }), { types, level, daysPerWeek, at: `${types}/${level}/${daysPerWeek}` })
  })))
  test('keeps chosen types even, rucks apart, hard intervals capped, and progresses', () => {
    each((plan, { types, level, daysPerWeek, at }) => {
      const list = training(plan)
      expect(list.length, at).toBe(daysPerWeek * 4)
      const typeOf = (id) => TYPES.find((t) => WORKOUT_TYPES.find((x) => x.value === t).pool.includes(id))
      const counts = types.map((t) => list.filter((e) => typeOf(e.workoutId) === t).length)
      expect(counts.reduce((a, b) => a + b, 0), at).toBe(list.length)
      expect(Math.max(...counts) - Math.min(...counts), at).toBeLessThanOrEqual(3)
      const rucks = list.filter((e) => e.workoutId === 'mil-ruck').map((e) => e.day)
      rucks.slice(1).forEach((d, i) => expect(d - rucks[i], at).toBeGreaterThanOrEqual(10))
      const hard = list.filter((e) => HARD_INTERVAL.has(e.workoutId)).map((e) => e.day)
      hard.forEach((d) => expect(hard.filter((x) => x <= d && d - x < 7).length, at).toBeLessThanOrEqual(HARD_PER_WEEK[LEVELS.indexOf(level)]))
      expect(list.map((e) => e.week), at).toEqual(list.map((e) => Math.floor(e.day / 7) + 1))
    })
  }, 120000)
})
