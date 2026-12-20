// Phase 6 helpers: exercise swap, last-session hints, PR detection, muscle recovery.
import { EXERCISES } from '../data/exercises'

const NAME_MAP = Object.fromEntries(EXERCISES.map((e) => [e.name.toLowerCase(), e]))
const RECOVERY_CATS = ['Warmup', 'Stretch']

// ---------- Exercise identity ----------
export const exerciseKey = (ex) =>
  ex.id && ex.id !== 'custom' && !String(ex.id).startsWith('custom-') ? ex.id : `custom:${(ex.name || '').trim().toLowerCase()}`

// History entries logged before Phase 6 only carry a name, so fall back to it.
function loggedKey(le) {
  if (le.exerciseId) return le.exerciseId.startsWith('custom-') ? `custom:${(le.name || '').toLowerCase()}` : le.exerciseId
  const base = NAME_MAP[(le.name || '').toLowerCase()]
  return base ? base.id : `custom:${(le.name || '').toLowerCase()}`
}

// ---------- 1-tap swap ----------
const FAMILY = {
  Legs: 'lower', Quads: 'lower', Glutes: 'lower', Hamstrings: 'lower', 'Posterior Chain': 'lower', Calves: 'lower',
  Back: 'pull', 'Upper Back': 'pull', Biceps: 'pull', Grip: 'pull',
  Chest: 'push', Triceps: 'push', Shoulders: 'push',
  Core: 'core', Abs: 'core',
  Conditioning: 'cardio', 'Full Body': 'cardio',
}
const EQUIP_RANK = { None: 0, 'Resistance Band': 0, 'Jump Rope': 0, Dumbbells: 1, 'Pull-up Bar': 1, 'Full Gym': 2 }
const DIFF_RANK = { Beginner: 0, Intermediate: 1, Advanced: 2 }

/** 2–3 alternatives for the same primary muscle group (falls back to the same movement family). */
export function findAlternatives(current, count = 3, inSession = []) {
  const used = new Set(inSession)
  const base = EXERCISES.find((e) => e.id === current.id)
  const category = base?.category
  const recovery = RECOVERY_CATS.includes(category)
  const pool = EXERCISES.filter((e) => e.id !== current.id && e.name !== current.name
    && (recovery ? e.category === category : !RECOVERY_CATS.includes(e.category)))
  const fam = FAMILY[current.muscleGroup]
  const score = (e) => {
    let s = 0
    if (e.muscleGroup === current.muscleGroup) s += 100
    else if (fam && FAMILY[e.muscleGroup] === fam) s += 40
    else return -1
    if (used.has(e.id)) s -= 30 // already in this workout
    if (e.type === current.type) s += 10
    if (e.equipment === current.equipment) s += 8
    else if ((EQUIP_RANK[e.equipment] ?? 0) <= (EQUIP_RANK[current.equipment] ?? 0)) s += 4
    s -= Math.abs((DIFF_RANK[e.difficulty] ?? 1) - (DIFF_RANK[base?.difficulty] ?? 1)) * 3
    return s
  }
  return pool.map((e) => [e, score(e)]).filter(([, s]) => s >= 0).sort((a, b) => b[1] - a[1]).slice(0, count).map(([e]) => e)
}

// ---------- Last session & personal records ----------
/** Most recent logged performance for this exercise, or null. */
export function lastPerformance(history, key) {
  for (const h of history) {
    const le = (h.exercises || []).find((e) => loggedKey(e) === key && e.sets?.length)
    if (le) return { date: h.date, type: le.type, sets: le.sets }
  }
  return null
}

export function describeSet(type, s, unit) {
  if (!s) return ''
  if (type === 'timed') return `${s.value}s`
  return s.weight ? `${s.value} reps @ ${s.weight} ${unit}` : `${s.value} reps`
}

/** Pick the "headline" set: heaviest, then most reps. */
export function topSet(sets = []) {
  return [...sets].sort((a, b) => (Number(b.weight) || 0) - (Number(a.weight) || 0) || (Number(b.value) || 0) - (Number(a.value) || 0))[0]
}

const EMPTY_BEST = { weight: 0, weightReps: 0, reps: 0, seconds: 0 }

function foldSet(best, type, s) {
  const value = Number(s.value) || 0
  const weight = Number(s.weight) || 0
  const b = { ...best }
  if (type === 'timed') b.seconds = Math.max(b.seconds, value)
  else {
    if (weight > b.weight) { b.weight = weight; b.weightReps = value }
    else if (weight === b.weight && weight > 0) b.weightReps = Math.max(b.weightReps, value)
    if (!weight) b.reps = Math.max(b.reps, value)
  }
  return b
}

/** All-time bests per exercise from the history log plus the saved personalRecords store. */
export function allTimeBests(history, records = {}) {
  const out = {}
  Object.entries(records).forEach(([k, r]) => { out[k] = { ...EMPTY_BEST, ...r } })
  history.forEach((h) => (h.exercises || []).forEach((le) => {
    const k = loggedKey(le)
    out[k] = (le.sets || []).reduce((b, s) => foldSet(b, le.type, s), out[k] || EMPTY_BEST)
  }))
  return out
}

export function isPR(best, type, s) {
  if (!best) return false // first time doing it: nothing to beat yet
  const value = Number(s.value) || 0
  const weight = Number(s.weight) || 0
  if (type === 'timed') return best.seconds > 0 && value > best.seconds
  if (weight > 0) {
    if (best.weight > 0) return weight > best.weight || (weight === best.weight && value > best.weightReps)
    return false
  }
  return best.reps > 0 && value > best.reps
}

/** For each exercise in a session, which done sets beat the running all-time best. */
export function sessionPRs(exercises, bests) {
  return exercises.map((ex) => {
    let best = bests[exerciseKey(ex)]
    return ex.sets.map((s) => {
      if (!s.done) return false
      const hit = isPR(best, ex.type, s)
      if (best) best = foldSet(best, ex.type, s)
      return hit
    })
  })
}

/** Merge a finished session into the personalRecords store. */
export function updateRecords(records, session) {
  const next = { ...records }
  session.exercises.forEach((le) => {
    const k = loggedKey(le)
    const b = (le.sets || []).reduce((acc, s) => foldSet(acc, le.type, s), { ...EMPTY_BEST, ...(next[k] || {}) })
    next[k] = { ...b, name: le.name, type: le.type, updatedAt: Date.now() }
  })
  return next
}

export function mergeRecords(a = {}, b = {}) {
  const out = { ...b }
  Object.entries(a).forEach(([k, r]) => {
    const o = out[k]
    if (!o) { out[k] = r; return }
    const heavier = (r.weight || 0) > (o.weight || 0) || ((r.weight || 0) === (o.weight || 0) && (r.weightReps || 0) >= (o.weightReps || 0))
    out[k] = {
      ...o, ...r,
      weight: heavier ? r.weight || 0 : o.weight || 0,
      weightReps: heavier ? r.weightReps || 0 : o.weightReps || 0,
      reps: Math.max(r.reps || 0, o.reps || 0),
      seconds: Math.max(r.seconds || 0, o.seconds || 0),
      updatedAt: Math.max(r.updatedAt || 0, o.updatedAt || 0),
    }
  })
  return out
}

// ---------- 72-hour recovery ----------
export const REGIONS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves']
const REGION_MAP = {
  Chest: ['Chest'], Back: ['Back'], 'Upper Back': ['Back'], 'Lower Back': ['Back'],
  Shoulders: ['Shoulders'], Biceps: ['Arms'], Triceps: ['Arms'], Grip: ['Arms'],
  Core: ['Core'], Abs: ['Core'],
  Legs: ['Quads', 'Glutes', 'Hamstrings', 'Calves'], Quads: ['Quads'], Hamstrings: ['Hamstrings'], Glutes: ['Glutes'], Calves: ['Calves'],
  'Posterior Chain': ['Hamstrings', 'Glutes', 'Back'],
  Conditioning: ['Quads', 'Calves'],
  'Full Body': REGIONS,
}

function muscleOf(le) {
  if (le.muscleGroup) return le.muscleGroup
  return NAME_MAP[(le.name || '').toLowerCase()]?.muscleGroup
}

/** Hours since each region was last trained (main work only, warmups and stretches skipped). */
export function recoveryState(history, now = Date.now()) {
  const hours = {}
  history.forEach((h) => {
    if (RECOVERY_CATS.includes(h.category)) return
    const t = h.completedAt ? Date.parse(h.completedAt) : Date.parse(`${h.date}T12:00:00`)
    const ago = (now - t) / 36e5
    if (!(ago >= 0 && ago < 72)) return
    ;(h.exercises || []).forEach((le) => {
      if (le.section && le.section !== 'Main') return
      const base = NAME_MAP[(le.name || '').toLowerCase()]
      if (base && RECOVERY_CATS.includes(base.category)) return
      ;(REGION_MAP[muscleOf(le)] || []).forEach((r) => {
        if (hours[r] == null || ago < hours[r]) hours[r] = ago
      })
    })
  })
  return Object.fromEntries(REGIONS.map((r) => {
    const a = hours[r]
    const status = a == null ? 'fresh' : a < 24 ? 'fatigued' : a < 48 ? 'recovering' : 'ready'
    return [r, { status, hours: a }]
  }))
}
