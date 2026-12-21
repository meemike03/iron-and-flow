import { BUILT_IN_WORKOUTS } from '../data/workouts'
import { addDays, dateKey, workoutFocus } from './utils'

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
const BY_ID = Object.fromEntries(BUILT_IN_WORKOUTS.map((w) => [w.id, w]))

// Selectable workout types for the plan generator, each with an ordered rotation
// so consecutive sessions of the same type hit different areas.
export const WORKOUT_TYPES = [
  { value: 'Calisthenics', label: 'Calisthenics', sub: 'Bodyweight strength', pool: ['cal-push', 'cal-legs', 'cal-pull', 'cal-core', 'cal-zero-equip', 'cal-pullup-dip'] },
  { value: 'Military', label: 'Military', sub: 'PT tests, rucks, grit', pool: ['mil-pt-test', 'mil-endurance', 'mil-ruck', 'mil-grit'] },
  { value: 'Weights', label: 'Regular (Weights)', sub: 'Barbell & dumbbell', pool: ['wt-upper', 'wt-lower', 'wt-db-full', 'wt-db-hypertrophy', 'wt-full-strength'] },
  { value: 'Cardio', label: 'Cardio', sub: 'Sprints, rope, endurance', pool: ['card-hiit-sprint', 'card-low-impact', 'card-jump-rope', 'card-bw-burn', 'card-engine'] },
  { value: 'Other', label: 'Other', sub: 'HIIT, core, mobility, express', pool: ['oth-hiit', 'oth-core', 'oth-mobility', 'oth-express'] },
]
const POOLS = Object.fromEntries(WORKOUT_TYPES.map((t) => [t.value, t.pool]))

// Older single-goal profiles map onto type mixes.
export const GOALS = ['Calisthenics', 'Weight Training', 'Military Prep', 'Balanced']
const GOAL_TYPES = {
  Calisthenics: ['Calisthenics'],
  'Weight Training': ['Weights'],
  'Military Prep': ['Military', 'Other'],
  Balanced: ['Calisthenics', 'Weights', 'Military', 'Other'],
}
export const typesForGoal = (goal) => GOAL_TYPES[goal] || GOAL_TYPES.Balanced

// ---------- Warmup & stretch styles ----------
export const WARMUP_STYLES = [
  { value: 'regular', label: 'Regular' },
  { value: 'band', label: 'Band' },
  { value: 'none', label: 'None' },
]
export const STRETCH_STYLES = [
  { value: 'regular', label: 'Regular' },
  { value: 'yoga', label: 'Yoga' },
  { value: 'none', label: 'None' },
]
const WARMUPS = {
  regular: { upper: 'wu-upper', lower: 'wu-lower', full: 'wu-5min' },
  band: { upper: 'wu-band-upper', lower: 'wu-band-lower', full: 'wu-band-full' },
}
const STRETCHES = {
  regular: { upper: 'st-upper', lower: 'st-hips', full: 'st-5min' },
  yoga: { upper: 'yoga-upper', lower: 'yoga-hips', full: 'yoga-post' },
}
const RECOVERY = {
  regular: ['st-post-full', 'oth-mobility', 'st-hips', 'st-back', 'st-upper'],
  yoga: ['yoga-morning', 'yoga-hips', 'yoga-post', 'yoga-upper'],
}

/** The warmup routine id for a style and a workout (matched to its upper/lower/full focus), or null. */
export const warmupFor = (style, workout) => WARMUPS[style]?.[workoutFocus(workout)] || null
export const stretchFor = (style, workout) => STRETCHES[style]?.[workoutFocus(workout)] || null

// Which weekday offsets (0 = plan start) are training days.
const TRAINING_PATTERN = {
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
}

function poolFor(type, level) {
  const lvl = LEVELS.indexOf(level)
  const ids = POOLS[type] || []
  // Keep everything at or below the user's level; widen one step if that leaves too little variety.
  let pool = ids.filter((id) => LEVELS.indexOf(BY_ID[id].difficulty) <= lvl)
  if (pool.length < 2) pool = ids.filter((id) => LEVELS.indexOf(BY_ID[id].difficulty) <= lvl + 1)
  if (level === 'Advanced') pool = [...pool].sort((a, b) => LEVELS.indexOf(BY_ID[b].difficulty) - LEVELS.indexOf(BY_ID[a].difficulty))
  return pool
}

/**
 * Returns { [dateKey]: [{ type, workoutId, warmup?, stretch? }] } for the next 28 days.
 * Training days rotate evenly through the chosen types; each type cycles through its own pool.
 */
export function generatePlan({ types, goal, daysPerWeek, level, warmup = 'regular', stretch = 'regular', minutes = null, start = new Date() }) {
  const chosen = (types && types.length ? types : typesForGoal(goal)).filter((t) => POOLS[t])
  const pattern = TRAINING_PATTERN[daysPerWeek] || TRAINING_PATTERN[3]
  const pools = Object.fromEntries(chosen.map((t) => [t, poolFor(t, level)]))
  const used = Object.fromEntries(chosen.map((t) => [t, 0]))
  const recovery = RECOVERY[stretch] || null
  const plan = {}
  let t = 0
  let r = 0
  let last = null
  for (let i = 0; i < 28; i++) {
    const key = dateKey(addDays(start, i))
    if (pattern.includes(i % 7)) {
      const type = chosen[t % chosen.length]
      const pool = pools[type]
      let id = pool[used[type] % pool.length]
      // Never the same routine twice in a row.
      if (id === last && pool.length > 1) { used[type]++; id = pool[used[type] % pool.length] }
      used[type]++
      plan[key] = [{ type: 'workout', workoutId: id, warmup, stretch, ...(minutes ? { minutes } : {}) }]
      last = id
      t++
    } else {
      plan[key] = [{ type: 'rest', workoutId: recovery ? recovery[r % recovery.length] : null }]
      r++
    }
  }
  return plan
}
