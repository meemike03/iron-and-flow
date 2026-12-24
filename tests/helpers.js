import { BUILT_IN_WORKOUTS } from '../src/data/workouts'
import { EXERCISE_MAP } from '../src/data/exercises'
import { WORKOUT_TYPES, plannedWorkout } from '../src/lib/planner'
import { setList } from '../src/lib/prescribe'

export const BY_ID = Object.fromEntries(BUILT_IN_WORKOUTS.map((w) => [w.id, w]))
export const lookup = (id) => BY_ID[id]
export const NOW = Date.parse('2026-12-24T18:00:00')
export const TYPES = WORKOUT_TYPES.map((t) => t.value)
// Every combination of the 5 selectable types.
export const MIXES = Array.from({ length: 31 }, (_, i) => TYPES.filter((_, b) => ((i + 1) >> b) & 1))
export const log = (hoursAgo, ids, sets = 4, extra = {}) => ({
  id: 'h', date: '2026-12-24', completedAt: new Date(NOW - hoursAgo * 36e5).toISOString(), category: 'Weights', ...extra,
  exercises: ids.map((id) => ({ name: EXERCISE_MAP[id].name, exerciseId: id, muscleGroup: EXERCISE_MAP[id].muscleGroup, type: 'reps', section: 'Main', sets: Array(sets).fill({ value: 10 }) })),
})
export const training = (plan) => Object.values(plan).map(([e], day) => ({ ...e, day })).filter((e) => e.type === 'workout')
export const loadOf = (e) => setList(plannedWorkout(e, BY_ID[e.workoutId]))
