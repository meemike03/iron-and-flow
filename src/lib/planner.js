import { BUILT_IN_WORKOUTS } from '../data/workouts'
import { EXERCISES, EXERCISE_MAP } from '../data/exercises'
import { addDays, dateKey, estimateMinutes, workoutFocus } from './utils'
import { mainBudget, prescribe, setList, slotOf } from './prescribe'
import {
  COMPOUND, HARD_INTERVAL, HARD_PER_WEEK, HARD_SETS, LEVELS, MUSCLES, MUSCLE_TYPES, RUCK_GAP_DAYS,
  fatigueSets, growthOf, growthSets, levelIndex, soreMuscles, weeklyTarget,
} from './science'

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

// Beginners can use intermediate routines (prescribe() swaps in easier versions); advanced routines stay out of reach.
function poolFor(type, level) {
  const top = Math.max(1, levelIndex(level))
  return (POOLS[type] || []).filter((id) => LEVELS.indexOf(BY_ID[id].difficulty) <= top)
}

const lookup = (id) => BY_ID[id]

/** Main-part minutes for a planned entry, or null when the plan has no session length. */
export function entryBudget(entry, workout, find = lookup) {
  if (!entry.minutes) return null
  const warm = find(warmupFor(entry.warmup, workout))
  const cool = find(stretchFor(entry.stretch, workout))
  return mainBudget(entry.minutes, (warm ? estimateMinutes(warm, find) : 0) + (cool ? estimateMinutes(cool, find) : 0))
}

/** The session a planned entry will produce (before any same-day recovery changes). Entries from older plans keep the routine as written. */
export function plannedWorkout(entry, workout, find = lookup) {
  if (!entry?.week || !workout || ['Warmup', 'Stretch'].includes(workout.category)) return workout
  return prescribe(workout, { level: entry.level, week: entry.week, extras: entry.extras, mainMinutes: entryBudget(entry, workout, find) })
}

const addInto = (a, b) => { const out = { ...a }; Object.entries(b).forEach(([m, v]) => { out[m] = (out[m] || 0) + v }); return out }
const overlap = (a, b) => MUSCLES.reduce((n, m) => n + ((a[m] || 0) >= HARD_SETS && (b[m] || 0) >= HARD_SETS ? Math.min(a[m], b[m]) : 0), 0)
const BEAM = 24
// Working sets per session before we stop adding top-up exercises.
const SESSION_SETS = [16, 22, 28]
const EXTRAS_PER_SESSION = 4
const EXTRA_GEAR = { Calisthenics: ['None', 'Pull-up Bar'], Weights: ['Dumbbells', 'Full Gym', 'None'], Military: ['None', 'Pull-up Bar'] }

/**
 * Returns { [dateKey]: [{ type, workoutId, level, week, extras?, warmup?, stretch?, minutes? }] } for the next 28 days.
 * 1. Picks the order of routines: chosen types stay even, hard work on the same muscles isn't back to back,
 *    hard intervals are capped and spaced, rucks are at least 10 days apart.
 * 2. Adds small top-up exercises where a muscle would miss its weekly sets (Weights and Calisthenics plans).
 */
export function generatePlan({ types, goal, daysPerWeek, level, warmup = 'regular', stretch = 'regular', minutes = null, start = new Date(), history = [] }) {
  const chosen = (types && types.length ? types : typesForGoal(goal)).filter((t) => POOLS[t])
  const pattern = TRAINING_PATTERN[daysPerWeek] || TRAINING_PATTERN[3]
  const l = levelIndex(level)
  const growth = chosen.some((t) => MUSCLE_TYPES.includes(t))
  const options = chosen.flatMap((type) => poolFor(type, level).map((id) => ({ type, id })))
  const entryFor = (id, week, extras) => ({ type: 'workout', workoutId: id, warmup, stretch, ...(minutes ? { minutes } : {}), level, week, ...(extras?.length ? { extras } : {}) })
  const cache = {}
  const loadOf = (id, week, extras = []) => (cache[`${id}|${week}|${extras.join()}`] ||= (() => {
    const w = plannedWorkout(entryFor(id, week, extras), BY_ID[id])
    const items = setList(w)
    return { growth: growthSets(items), fatigue: fatigueSets(items), sets: items.reduce((n, i) => n + i.sets, 0) }
  })())

  // What the person already did still counts on day one.
  const soreNow = Object.fromEntries(Object.entries(soreMuscles(history, start.getTime())).map(([m, v]) => [m, v.sets]))
  const days = Array.from({ length: 28 }, (_, i) => i).filter((i) => pattern.includes(i % 7))

  // ---------- 1. Order of routines (small beam search) ----------
  let beam = [{ cost: 0, seq: [], counts: {}, used: {}, volume: {} }]
  days.forEach((day, n) => {
    const week = Math.floor(day / 7) + 1
    const endOfWeek = n === days.length - 1 || Math.floor(days[n + 1] / 7) + 1 !== week
    const next = []
    beam.forEach((s) => {
      const prev = s.seq.at(-1)
      const least = Math.min(...chosen.map((t) => s.counts[t] || 0))
      options.forEach(({ type, id }) => {
        const load = loadOf(id, week)
        let cost = s.cost + 12 * ((s.counts[type] || 0) - least)
        const before = prev && day - prev.day === 1 ? loadOf(prev.id, prev.week).fatigue : day === 0 ? soreNow : null
        if (before) cost += 1.5 * overlap(before, load.fatigue)
        if (HARD_INTERVAL.has(id)) {
          const recent = s.seq.filter((x) => HARD_INTERVAL.has(x.id) && day - x.day < 7)
          if (recent.length >= HARD_PER_WEEK[l]) cost += 60
          if (recent.some((x) => day - x.day === 1)) cost += 25
        }
        if (id === 'mil-ruck' && s.seq.some((x) => x.id === id && day - x.day < RUCK_GAP_DAYS)) cost += 200
        if (prev?.id === id) cost += 10
        // Use the whole pool, leaning towards routines written for this level.
        cost += 3 * (s.used[id] || 0) + Math.abs(LEVELS.indexOf(BY_ID[id].difficulty) - l)
        let volume = addInto(s.volume, load.growth)
        if (endOfWeek) {
          if (growth) cost += MUSCLES.reduce((sum, m) => {
            const target = weeklyTarget(m, level, week)
            const got = volume[m] || 0
            return sum + 0.6 * Math.max(0, target - got) + 0.4 * Math.max(0, got - 2 * target)
          }, 0)
          volume = {}
        }
        next.push({ cost, volume, seq: [...s.seq, { day, week, type, id, extras: [] }], counts: { ...s.counts, [type]: (s.counts[type] || 0) + 1 }, used: { ...s.used, [id]: (s.used[id] || 0) + 1 } })
      })
    })
    beam = next.sort((a, b) => a.cost - b.cost).slice(0, BEAM)
  })
  const seq = beam[0].seq

  // ---------- 2. Top up muscles that would fall short ----------
  if (growth) [1, 2, 3, 4].forEach((week) => topUp(seq, week, { level, l, loadOf, soreNow }))

  // ---------- Calendar entries ----------
  const byDay = Object.fromEntries(seq.map((x) => [x.day, x]))
  const recovery = RECOVERY[stretch] || null
  const plan = {}
  let r = 0
  for (let i = 0; i < 28; i++) {
    const x = byDay[i]
    plan[dateKey(addDays(start, i))] = [x ? entryFor(x.id, x.week, x.extras) : { type: 'rest', workoutId: recovery ? recovery[r++ % recovery.length] : null }]
  }
  return plan
}

function topUp(seq, week, { level, l, loadOf, soreNow }) {
  const sessions = seq.filter((x) => x.week === week)
  const volume = () => sessions.reduce((v, x) => addInto(v, loadOf(x.id, week, x.extras).growth), {})
  // Squared, so a muscle getting nothing matters more than several being slightly under.
  const shortBy = (v) => MUSCLES.reduce((n, m) => {
    const target = weeklyTarget(m, level, week)
    return n + (Math.max(0, target - (v[m] || 0)) ** 2) / target
  }, 0)
  const skip = new Set()
  for (let guard = 0; guard < 30; guard++) {
    const v = volume()
    const lag = MUSCLES.filter((m) => !skip.has(m)).map((m) => [m, 1 - (v[m] || 0) / weeklyTarget(m, level, week)]).filter(([, d]) => d > 0.05).sort((a, b) => b[1] - a[1])[0]
    if (!lag) return
    const [muscle] = lag
    let best = null
    sessions.forEach((x) => {
      const gear = EXTRA_GEAR[x.type]
      const now = loadOf(x.id, week, x.extras)
      if (!gear || x.id === 'mil-ruck' || x.extras.length >= EXTRAS_PER_SESSION || now.sets >= SESSION_SETS[l] + (week >= 3 ? 5 : 0)) return
      const slots = new Set(BY_ID[x.id].exercises.map((i) => slotOf(EXERCISE_MAP[i.exerciseId])))
      const inRoutine = new Set(BY_ID[x.id].exercises.map((i) => i.exerciseId))
      const around = seq.filter((y) => Math.abs(y.day - x.day) === 1).map((y) => loadOf(y.id, y.week, y.extras).fatigue)
      if (x.day === 0) around.push(soreNow)
      EXERCISES.forEach((e) => {
        if ((growthOf(e)[muscle] || 0) < 1 || !gear.includes(e.equipment) || e.category === 'Warmup' || e.category === 'Cardio') return
        if (LEVELS.indexOf(e.difficulty) > l || inRoutine.has(e.id) || x.extras.includes(e.id)) return
        const after = loadOf(x.id, week, [...x.extras, e.id])
        // Never create hard work on the same muscle two days running.
        const clash = around.some((f) => Object.keys(growthOf(e)).some((m) => (f[m] || 0) >= HARD_SETS && (after.fatigue[m] || 0) >= HARD_SETS && (after.fatigue[m] || 0) > (now.fatigue[m] || 0)))
        if (clash) return
        const gain = shortBy(v) - shortBy(addInto(v, Object.fromEntries(MUSCLES.map((m) => [m, (after.growth[m] || 0) - (now.growth[m] || 0)]))))
        if (gain < 0.75) return
        // Prefer real gear in weights sessions, compound moves, the day that has done least for this muscle, and days that already train that area.
        const value = gain + (COMPOUND.has(e.id) ? 0.5 : 0) + (x.type === 'Weights' && e.equipment !== 'None' ? 1 : 0) - (slots.has(slotOf(e)) ? 0 : 0.75) - 0.15 * (now.growth[muscle] || 0) - 0.05 * now.sets
        if (!best || value > best.value) best = { value, x, id: e.id }
      })
    })
    if (best) best.x.extras = [...best.x.extras, best.id]
    else skip.add(muscle)
  }
}

/** What a plan delivers per week on average: effective sets and target per muscle, for the preview. */
export function planSummary(plan, { types, level }) {
  const entries = Object.values(plan).flat().filter((e) => e.type === 'workout')
  const volume = entries.reduce((v, e) => addInto(v, growthSets(setList(plannedWorkout(e, BY_ID[e.workoutId])))), {})
  const muscles = MUSCLES.map((m) => ({
    muscle: m,
    sets: Math.round((volume[m] || 0) / 4),
    target: Math.round([1, 2, 3, 4].reduce((n, w) => n + weeklyTarget(m, level, w), 0) / 4),
  }))
  return {
    muscles,
    short: muscles.filter((m) => m.sets < m.target * 0.75).map((m) => m.muscle),
    growth: types.some((t) => MUSCLE_TYPES.includes(t)),
  }
}
