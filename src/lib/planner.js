import { BUILT_IN_WORKOUTS } from '../data/workouts'
import { addDays, dateKey } from './utils'

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']

// Ordered rotations so consecutive training days hit different areas.
const POOLS = {
  Calisthenics: ['cal-push', 'cal-legs', 'cal-pull', 'cal-core', 'cal-zero-equip', 'cal-pullup-dip'],
  'Weight Training': ['wt-upper', 'wt-lower', 'wt-db-full', 'wt-db-hypertrophy', 'wt-full-strength'],
  'Military Prep': ['mil-pt-test', 'mil-endurance', 'mil-ruck', 'mil-grit', 'oth-hiit', 'oth-core'],
  Balanced: ['cal-push', 'wt-lower', 'oth-hiit', 'cal-pull', 'wt-db-full', 'mil-endurance', 'oth-core', 'wt-upper', 'cal-legs', 'mil-pt-test', 'oth-express'],
}

export const GOALS = Object.keys(POOLS)

// Which weekday offsets (0 = plan start) are training days.
const TRAINING_PATTERN = {
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
}

const RECOVERY_ROTATION = ['st-post-full', 'oth-mobility', 'st-hips', 'st-back', 'st-upper']

function poolFor(goal, level) {
  const byId = Object.fromEntries(BUILT_IN_WORKOUTS.map((w) => [w.id, w]))
  const lvl = LEVELS.indexOf(level)
  const ids = POOLS[goal] || POOLS.Balanced
  // Keep everything at or below the user's level; beginners also get a few intermediate sessions if the pool is thin.
  let pool = ids.filter((id) => LEVELS.indexOf(byId[id].difficulty) <= lvl)
  if (pool.length < 3) pool = ids.filter((id) => LEVELS.indexOf(byId[id].difficulty) <= lvl + 1)
  // Advanced athletes lead with the hardest sessions.
  if (level === 'Advanced') pool = [...pool].sort((a, b) => LEVELS.indexOf(byId[b].difficulty) - LEVELS.indexOf(byId[a].difficulty))
  return pool
}

/** Returns { [dateKey]: [{ type, workoutId }] } for the next 28 days starting at `start`. */
export function generatePlan({ goal, daysPerWeek, level, start = new Date() }) {
  const pattern = TRAINING_PATTERN[daysPerWeek] || TRAINING_PATTERN[3]
  const pool = poolFor(goal, level)
  const plan = {}
  let t = 0
  let r = 0
  for (let i = 0; i < 28; i++) {
    const key = dateKey(addDays(start, i))
    if (pattern.includes(i % 7)) {
      plan[key] = [{ type: 'workout', workoutId: pool[t % pool.length] }]
      t++
    } else {
      plan[key] = [{ type: 'rest', workoutId: RECOVERY_ROTATION[r % RECOVERY_ROTATION.length] }]
      r++
    }
  }
  return plan
}
