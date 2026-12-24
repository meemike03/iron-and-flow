// Turns a routine into today's actual session: sets, reps, rest and exercise versions for the
// person's level and plan week, eased off for sore muscles, and fitted to their time.
// Everything here is deterministic so the plan preview matches the session that gets played.
import { EXERCISES, EXERCISE_MAP } from '../data/exercises'
import { resolveItem, workoutFocus } from './utils'
import { COMPOUND, LEVELS, SESSION_MUSCLE_CAP, growthOf, growthSets, hitsSore, kindOf, levelIndex } from './science'

const clamp = (n, [lo, hi]) => Math.max(lo, Math.min(hi, n))
const round5 = (n) => Math.max(5, Math.round(n / 5) * 5)

const SET_CAP = [3, 4, 5]
const LOAD_REPS = { main: [[8, 12], [6, 10], [5, 8]], iso: [[10, 15], [10, 15], [8, 15]] }
const REST = { main: [90, 120, 120], iso: [60, 60, 75] }

/**
 * Sets, reps/seconds and rest for one exercise.
 * Weeks 2 and 4 add reps, weeks 3 and 4 add a set. No deload week: a planned week off doesn't help growth.
 * `endurance` keeps rests short on purpose (military routines train work capacity).
 */
export function dose(e, raw, { level = 'Intermediate', week = 1, endurance = false } = {}) {
  const l = levelIndex(level)
  const kind = kindOf(e)
  const base = { sets: Number(raw?.sets) || e.defaultSets || 3, reps: Number(raw?.repsOrSeconds) || e.defaultRepsOrSeconds || 10, rest: Number(raw?.restSeconds ?? e.defaultRestSeconds) || 0 }
  if (kind === 'mobility') return { sets: base.sets, repsOrSeconds: base.reps, restSeconds: base.rest }
  const later = week >= 3 ? 1 : 0
  const more = week % 2 === 0
  const main = COMPOUND.has(e.id)
  const growthSetsFor = Math.min(SET_CAP[l], (main ? [2, 3, 4][l] : [2, 3, 3][l]) + later)
  const scaled = (n, f) => Math.max(1, Math.round(n * f[l] * (more ? 1.1 : 1)))

  if (kind === 'load') {
    const reps = clamp(base.reps, LOAD_REPS[main ? 'main' : 'iso'][l]) + (more ? 1 : 0)
    return { sets: growthSetsFor, repsOrSeconds: reps, restSeconds: Math.max(REST[main ? 'main' : 'iso'][l], main ? Math.min(base.rest, 180) : 0) }
  }
  if (kind === 'body') {
    // Bodyweight can't add weight, so difficulty comes from reps, slower rest cuts and harder versions.
    const reps = Math.max(scaled(base.reps, [0.75, 1, 1.2]), more ? Math.round(base.reps * [0.75, 1, 1.2][l]) + 1 : 1)
    return { sets: growthSetsFor, repsOrSeconds: reps, restSeconds: endurance ? [75, 60, 45][l] : Math.max(main ? 90 : 60, main ? Math.min(base.rest, 120) : 0) }
  }
  if (kind === 'hold') return { sets: growthSetsFor, repsOrSeconds: clamp(round5(scaled(base.reps, [0.7, 1, 1.25])), [15, 60]), restSeconds: [45, 45, 30][l] }
  if (kind === 'ruck') return { sets: clamp(base.sets + l - 1 + later, [2, 6]), repsOrSeconds: base.reps, restSeconds: [90, 60, 60][l] }
  if (kind === 'sprint') {
    const work = clamp(base.reps, [15, 30])
    return { sets: clamp(base.sets + (l - 1) * 2 + later, [3, 10]), repsOrSeconds: work, restSeconds: round5(work * [3, 2, 1.5][l]) }
  }
  if (kind === 'steady') return { sets: clamp(base.sets + l - 1 + later, [1, 5]), repsOrSeconds: e.type === 'timed' ? round5(scaled(base.reps, [0.75, 1, 1.25])) : scaled(base.reps, [0.75, 1, 1.25]), restSeconds: base.rest ? [30, 20, 15][l] : 0 }
  // Intervals
  const sets = clamp(base.sets + l - 1 + later, [2, 6])
  if (e.type === 'timed') {
    const work = round5(clamp(base.reps * (more ? 1.1 : 1), [[20, 30], [25, 40], [30, 60]][l]))
    return { sets, repsOrSeconds: work, restSeconds: round5(work * [1.5, 1, 0.5][l]) }
  }
  return { sets, repsOrSeconds: scaled(base.reps, [0.6, 1, 1.2]), restSeconds: [60, 45, 30][l] }
}

// Easier versions so beginners can follow any routine safely.
const EASIER = {
  'pull-up': 'negative-pull-up', 'chin-up': 'inverted-row', 'hanging-knee-raise': 'dead-bug',
  'diamond-push-up': 'incline-push-up', 'pike-push-up': 'push-up', 'hand-release-push-up': 'push-up', dip: 'bench-dip',
  'bulgarian-split-squat': 'step-up', 'jump-squat': 'calf-raise', 'pistol-squat': 'bodyweight-squat',
  'barbell-back-squat': 'goblet-squat', 'bench-press': 'db-bench-press', 'overhead-press': 'db-shoulder-press', 'barbell-row': 'db-row',
  'romanian-deadlift': 'db-rdl', deadlift: 'db-rdl', 'db-incline-press': 'db-bench-press', 'db-walking-lunge': 'walking-lunge', 'db-skullcrusher': 'bench-dip',
  'hollow-hold': 'plank', 'side-plank': 'russian-twist', 'v-up': 'sit-up', 'l-sit': 'plank',
  burpee: 'step-jack', 'eight-count-bodybuilder': 'mountain-climber', 'squat-thrust': 'mountain-climber', 'bear-crawl': 'mountain-climber',
  'shuttle-run': 'high-knees', 'sprint-interval': 'high-knees', 'stair-sprint': 'step-up', 'skater-jump': 'lateral-shuffle', 'power-skip': 'march-in-place', 'tuck-jump': 'fast-feet',
  'jump-rope-double-under': 'jump-rope', 'jump-rope-alt-foot': 'jump-rope', 'kettlebell-swing': 'db-rdl', 'muscle-up': 'negative-pull-up', 'archer-push-up': 'push-up',
}

// ---------- Exercise picking ----------
const UPPER = ['Chest', 'Back', 'Upper Back', 'Shoulders', 'Biceps', 'Triceps', 'Grip']
const LOWER = ['Legs', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Posterior Chain', 'Hips']
const CORE = ['Core', 'Abs']
// Movement slots so a session is balanced instead of five chest exercises in a row.
export const slotOf = (e) => {
  if (e.category === 'Cardio' || e.muscleGroup === 'Conditioning' || e.muscleGroup === 'Full Body') return 'cardio'
  if (CORE.includes(e.muscleGroup)) return 'core'
  if (LOWER.includes(e.muscleGroup)) return 'lower'
  if (['Back', 'Upper Back', 'Biceps', 'Grip'].includes(e.muscleGroup)) return 'pull'
  if (UPPER.includes(e.muscleGroup)) return 'push'
  return 'other'
}

export function candidates(focus, equipment, level) {
  const have = new Set(['None', ...equipment])
  const lvl = levelIndex(level)
  return EXERCISES.filter((e) => {
    if (!have.has(e.equipment)) return false
    if (LEVELS.indexOf(e.difficulty) > lvl) return false
    if (e.category === 'Stretch' || kindOf(e) === 'mobility') return false
    // Of the warmup moves, only band work that loads a muscle counts as an exercise.
    if (e.category === 'Warmup' && !Object.keys(growthOf(e)).length) return false
    const s = slotOf(e)
    switch (focus) {
      case 'Upper Body': return s === 'push' || s === 'pull' || (s === 'core' && e.category !== 'Warmup')
      case 'Lower Body': return s === 'lower' || s === 'core'
      case 'Core': return s === 'core' || e.id === 'bear-crawl'
      case 'Cardio': return s === 'cardio' || ['jump-squat', 'skater-jump', 'mountain-climber'].includes(e.id)
      case 'Calisthenics': return e.category === 'Calisthenics' || (e.equipment === 'None' && s === 'core')
      case 'Military / Grit': return e.category === 'Military' || ['burpee', 'squat-thrust', 'mountain-climber', 'push-up', 'sit-up'].includes(e.id) || (lvl === 0 && e.category === 'Calisthenics')
      default: return true
    }
  })
}

// ---------- Time ----------
export const itemSeconds = (it, type) => it.sets * ((type === 'timed' ? it.repsOrSeconds : it.repsOrSeconds * 4) + it.restSeconds) + 15
/** Main-workout minutes left once the warmup and stretch are taken out of the session length. */
export const mainBudget = (minutes, extraMinutes) => Math.max(Math.ceil(minutes * 0.5), minutes - extraMinutes)

const FOCUS_FOR_CATEGORY = { Cardio: 'Cardio', Military: 'Military / Grit', Calisthenics: 'Calisthenics' }

/**
 * Today's version of a routine. Keeps its id and title.
 * plan: { level, week, extras: [exerciseId] } · mainMinutes: time for the main part, or null for no limit
 * sore: from soreMuscles() · easeOff: last time was rated Brutal
 */
export function prescribe(workout, { level = 'Intermediate', week = 1, extras = [], mainMinutes = null, sore = {}, easeOff = false } = {}) {
  const l = levelIndex(level)
  const endurance = workout.category === 'Military'
  const opts = { level, week, endurance }
  const make = (e, raw) => ({ e, item: { exerciseId: e.id, ...dose(e, raw, opts) } })
  const seen = new Set()
  const list = []
  workout.exercises.forEach((raw) => {
    const authored = EXERCISE_MAP[raw.exerciseId]
    if (!authored) { // custom exercise: leave as its author wrote it
      const r = resolveItem(raw)
      list.push({ e: r, item: { ...raw, sets: r.sets, repsOrSeconds: r.repsOrSeconds, restSeconds: r.restSeconds } })
      return
    }
    const easier = l === 0 && EASIER[authored.id]
    const e = easier ? EXERCISE_MAP[easier] : authored
    // An easier version that is already in the routine isn't repeated.
    if (easier && (seen.has(e.id) || workout.exercises.some((x) => x.exerciseId === e.id))) return
    seen.add(e.id)
    list.push(make(e, easier ? { sets: raw.sets } : raw))
  })
  extras.forEach((id) => { if (EXERCISE_MAP[id] && !seen.has(id)) { seen.add(id); list.push(make(EXERCISE_MAP[id])) } })

  // Trim routines that pile too much onto one muscle, smaller and later exercises first.
  for (let g = 0; g < 40; g++) {
    const over = Object.entries(growthSets(list.map((x) => ({ e: x.e, sets: x.item.sets })))).filter(([, n]) => n > SESSION_MUSCLE_CAP[l]).map(([m]) => m)
    const t = [...list].reverse().filter((x) => x.item.sets > 2 && over.some((m) => (growthOf(x.e)[m] || 0) >= 1)).sort((a, b) => b.item.sets - a.item.sets)[0]
    if (!t) break
    t.item.sets--
  }

  const eased = []
  list.forEach((x) => {
    const tired = hitsSore(x.e, sore)
    if ((easeOff || tired) && kindOf(x.e) !== 'mobility') {
      x.item.sets = Math.max(1, x.item.sets - 1)
      if (tired) eased.push(x.e.id)
    }
  })

  if (mainMinutes) fit(list, workout, mainMinutes, { l, level, make, seen, sore, light: easeOff })
  return { ...workout, exercises: list.map((x) => x.item), prescribed: true, eased, ...(mainMinutes ? { fittedMinutes: mainMinutes } : {}) }
}

function fit(list, workout, minutes, { l, level, make, seen, sore, light }) {
  const budget = minutes * 60
  const secs = (x) => itemSeconds(x.item, x.e.type)
  const sum = () => list.reduce((n, x) => n + secs(x), 0)
  const perSet = (x) => secs(x) - itemSeconds({ ...x.item, sets: x.item.sets - 1 }, x.e.type)
  const last = (fn) => { for (let i = list.length - 1; i >= 0; i--) if (fn(list[i])) return i; return -1 }

  // Very short sessions: tighter rests keep more work in, at a small cost.
  if (minutes <= 20) list.forEach((x) => { x.item.restSeconds = Math.min(x.item.restSeconds, minutes <= 12 ? 45 : 60) })
  const minCount = minutes <= 12 ? 2 : 3
  // Too long: trim to 2 sets, smaller moves first, then drop smaller moves, then whatever is last.
  for (let g = 0; g < 200 && sum() > budget + 60; g++) {
    let i = last((x) => !COMPOUND.has(x.e.id) && x.item.sets > 2)
    if (i < 0) i = last((x) => x.item.sets > (list.length > minCount ? 2 : 1))
    if (i >= 0) { list[i].item.sets--; continue }
    if (list.length <= minCount) break
    const drop = last((x) => !COMPOUND.has(x.e.id))
    list.splice(drop >= 0 ? drop : list.length - 1, 1)
  }
  // Too short: matching exercises for the least-trained muscles, then extra sets up to the level's cap.
  if (workout.subcategory !== 'Mobility') {
    const tag = workoutFocus(workout)
    const slotsHere = new Set([...list.map((x) => slotOf(x.e)), 'core'])
    const tooMuch = (e, sets) => {
      const now = growthSets([...list.map((x) => ({ e: x.e, sets: x.item.sets })), { e, sets }])
      return Object.entries(growthOf(e)).some(([m, w]) => w >= 1 && now[m] > SESSION_MUSCLE_CAP[l] * (m === 'Core' ? 0.75 : 1))
    }
    const focus = tag === 'upper' ? 'Upper Body' : tag === 'lower' ? 'Lower Body' : FOCUS_FOR_CATEGORY[workout.category] || (workout.subcategory === 'Core' ? 'Core' : 'Full Body')
    const gear = [...new Set(list.map((x) => x.e.equipment))].filter((e) => e !== 'None')
    const pool = candidates(focus, gear, level).filter((e) => !hitsSore(e, sore) && kindOf(e) !== 'ruck' && (workout.category !== 'Weights' || e.category === 'Weights' || slotOf(e) === 'core'))
    for (let g = 0; g < 20 && sum() < budget - 150; g++) {
      const done = {}
      list.forEach((x) => Object.entries(growthOf(x.e)).forEach(([m, w]) => { done[m] = (done[m] || 0) + w * x.item.sets }))
      const slots = {}
      list.forEach((x) => { slots[slotOf(x.e)] = (slots[slotOf(x.e)] || 0) + 1 })
      const load = (e) => {
        const g2 = Object.entries(growthOf(e))
        return g2.length ? Math.min(...g2.filter(([, w]) => w === Math.max(...g2.map(([, v]) => v))).map(([m]) => done[m] || 0)) : (slots[slotOf(e)] || 0) * 2
      }
      const next = pool.filter((e) => !seen.has(e.id)).map((e) => [e, load(e) - (COMPOUND.has(e.id) ? 0.5 : 0) + (slotsHere.has(slotOf(e)) ? 0 : 100)]).sort((a, b) => a[1] - b[1])
        .map(([e]) => make(e)).find((x) => sum() + secs(x) <= budget + 45 && !tooMuch(x.e, x.item.sets))
      if (!next) break
      if (light) next.item.sets = Math.max(1, next.item.sets - 1)
      seen.add(next.e.id)
      list.push(next)
    }
    for (let g = 0; g < 60; g++) {
      const cap = (x) => (['sprint', 'interval', 'steady', 'ruck'].includes(kindOf(x.e)) ? 6 : SET_CAP[l]) - (light ? 1 : 0)
      const t = list.filter((x) => kindOf(x.e) !== 'mobility' && !hitsSore(x.e, sore) && x.item.sets < cap(x) && !tooMuch(x.e, 1) && sum() + perSet(x) <= budget + 30)
        .sort((a, b) => a.item.sets - b.item.sets)[0]
      if (!t) break
      t.item.sets++
    }
  }
}

/** Sets per exercise in the shape the science helpers want. */
export const setList = (workout) => workout.exercises.map((raw) => ({ e: EXERCISE_MAP[raw.exerciseId] || resolveItem(raw), sets: Number(raw.sets) || 1 }))
