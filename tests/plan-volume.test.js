import { expect, test } from 'vitest'
import { generatePlan, plannedWorkout } from '../src/lib/planner'
import { LEVELS, growthSets } from '../src/lib/science'
import { estimateMinutes } from '../src/lib/utils'
import { BY_ID, MIXES, loadOf, lookup, training } from './helpers'

test('weights and calisthenics plans reach about the weekly target for big muscles', () => {
  ;[['Weights'], ['Calisthenics']].forEach((types) => LEVELS.forEach((level) => [3, 4, 5, 6].forEach((daysPerWeek) => {
    const volume = growthSets(training(generatePlan({ types, level, daysPerWeek })).flatMap(loadOf))
    ;['Chest', 'Back', 'Shoulders', 'Quads', 'Glutes'].forEach((m) => expect(volume[m] / 4, `${types} ${level} ${daysPerWeek} ${m}`).toBeGreaterThanOrEqual([6, 8, 10][LEVELS.indexOf(level)]))
  })))
})

test('a planned session length is respected', () => {
  MIXES.forEach((types) => LEVELS.forEach((level) => [20, 30, 60].forEach((minutes) => {
    training(generatePlan({ types, level, daysPerWeek: 4, minutes, warmup: 'none', stretch: 'none' })).forEach((e) => {
      expect(estimateMinutes(plannedWorkout(e, BY_ID[e.workoutId]), lookup), `${e.workoutId} ${level} ${minutes}`).toBeLessThanOrEqual(minutes + 2)
    })
  })))
}, 120000)

test('entries from older plans keep their routine as written', () => {
  expect(plannedWorkout({ type: 'workout', workoutId: 'wt-upper' }, BY_ID['wt-upper'])).toBe(BY_ID['wt-upper'])
})
