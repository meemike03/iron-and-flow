import { describe, expect, it } from 'vitest'
import { buildReminders } from '../src/lib/native'

const getWorkout = (id) => ({ push: { title: 'Push Day' }, legs: { title: 'Leg Day' } })[id]
const planned = (workoutId) => [{ id: workoutId, type: 'workout', workoutId, status: 'planned' }]
const now = new Date(2026, 11, 25, 18, 0)
const build = (schedule, time = '17:00') => buildReminders({ schedule, getWorkout, time, now })

describe('workout reminders', () => {
  it('reminds on planned days at the chosen time', () => {
    const [r] = build({ '2026-12-26': planned('push') }, '07:30')
    expect(r).toMatchObject({ id: 20261226, body: 'Push Day' })
    expect(r.schedule.at).toEqual(new Date(2026, 11, 26, 7, 30))
  })
  it("skips today when the time has passed, and keeps it when it hasn't", () => {
    const schedule = { '2026-12-25': planned('push') }
    expect(build(schedule, '17:00')).toEqual([])
    expect(build(schedule, '19:00')).toHaveLength(1)
  })
  it('skips rest days, finished workouts and deleted workouts', () => {
    expect(build({
      '2026-12-26': [{ id: 'r', type: 'rest', workoutId: null, status: 'planned' }],
      '2026-12-27': [{ id: 'd', type: 'workout', workoutId: 'legs', status: 'done' }],
      '2026-12-28': planned('gone'),
    })).toEqual([])
  })
})
