import { EXERCISE_MAP } from '../data/exercises'

export const CATEGORY_META = {
  Calisthenics: { label: 'Calisthenics', badge: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30', dot: 'bg-emerald-400' },
  Weights: { label: 'Weights', badge: 'bg-cyan-500/15 text-cyan-300 ring-cyan-500/30', dot: 'bg-cyan-400' },
  Military: { label: 'Military', badge: 'bg-amber-500/15 text-amber-300 ring-amber-500/30', dot: 'bg-amber-400' },
  Cardio: { label: 'Cardio', badge: 'bg-rose-500/15 text-rose-300 ring-rose-500/30', dot: 'bg-rose-400' },
  Other: { label: 'Other', badge: 'bg-violet-500/15 text-violet-300 ring-violet-500/30', dot: 'bg-violet-400' },
  Warmup: { label: 'Warmup', badge: 'bg-orange-500/15 text-orange-300 ring-orange-500/30', dot: 'bg-orange-400' },
  Stretch: { label: 'Stretch', badge: 'bg-sky-500/15 text-sky-300 ring-sky-500/30', dot: 'bg-sky-400' },
}

export const DIFFICULTY_META = {
  Beginner: 'text-emerald-300',
  Intermediate: 'text-amber-300',
  Advanced: 'text-rose-300',
}

export const EQUIPMENT_RANK = { None: 0, 'Resistance Band': 0, 'Jump Rope': 0, Dumbbells: 1, 'Pull-up Bar': 1, 'Full Gym': 2 }

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

// Resolve a routine item (built-in exerciseId or embedded custom exercise) into a full exercise description.
export function resolveItem(item) {
  const base = item.exerciseId ? EXERCISE_MAP[item.exerciseId] : null
  const custom = item.custom || {}
  return {
    id: item.exerciseId || custom.id || 'custom',
    name: base?.name || custom.name || 'Custom Exercise',
    muscleGroup: base?.muscleGroup || custom.muscleGroup || 'General',
    equipment: base?.equipment || custom.equipment || 'None',
    type: base?.type || custom.type || 'reps',
    cues: base?.cues || custom.cues || [],
    sets: Math.max(1, Number(item.sets) || 1),
    repsOrSeconds: Math.max(1, Number(item.repsOrSeconds) || 1),
    restSeconds: Math.max(0, Number(item.restSeconds) || 0),
  }
}

// Estimated duration in minutes. Reps take ~4s each, rest follows every set,
// and each exercise adds ~15s to get set up.
export function estimateMinutes(workout, lookup) {
  let seconds = 0
  const items = expandItems(workout, lookup)
  items.forEach((raw) => {
    const r = resolveItem(raw)
    const work = r.type === 'timed' ? r.repsOrSeconds : r.repsOrSeconds * 4
    seconds += r.sets * (work + r.restSeconds) + 15
  })
  return Math.max(1, Math.round(seconds / 60))
}

// Includes attached warmup/cooldown for custom workouts.
export function expandItems(workout, lookup) {
  if (!workout) return []
  const pre = workout.warmupId && lookup ? lookup(workout.warmupId)?.exercises || [] : []
  const post = workout.cooldownId && lookup ? lookup(workout.cooldownId)?.exercises || [] : []
  return [...pre, ...(workout.exercises || []), ...post]
}

export function workoutEquipment(workout) {
  const set = new Set((workout?.exercises || []).map((i) => resolveItem(i).equipment).filter((e) => e !== 'None'))
  if (set.size === 0) return ['None']
  if (set.has('Full Gym')) return ['Full Gym', ...[...set].filter((e) => e !== 'Full Gym')]
  return [...set]
}

export const durationBucket = (min) => (min < 20 ? 'under20' : min <= 40 ? '20to40' : 'over40')

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`
}

export const targetLabel = (r) => (r.type === 'timed' ? `${r.repsOrSeconds}s` : `${r.repsOrSeconds} reps`)

// ---------- Dates (local time, YYYY-MM-DD keys) ----------
export function dateKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export function addDays(d, n) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
export const todayKey = () => dateKey(new Date())
export function startOfWeek(d) {
  // Weeks start on Monday
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diff = (x.getDay() + 6) % 7
  return addDays(x, -diff)
}
export const prettyDate = (key, opts = { weekday: 'long', month: 'short', day: 'numeric' }) =>
  parseKey(key).toLocaleDateString(undefined, opts)

export function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ---------- Body focus (for matching warmups/stretches) ----------
const UPPER = new Set(['Chest', 'Back', 'Upper Back', 'Shoulders', 'Biceps', 'Triceps', 'Grip'])
const LOWER = new Set(['Legs', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Posterior Chain', 'Hips', 'Adductors', 'Ankles'])
/** 'upper' | 'lower' | 'full', from an explicit tag or the muscles its exercises hit. */
export function workoutFocus(workout) {
  if (!workout) return 'full'
  if (workout.focus) return workout.focus
  const groups = (workout.exercises || []).map((i) => resolveItem(i).muscleGroup)
  if (!groups.length) return 'full'
  const up = groups.filter((g) => UPPER.has(g)).length / groups.length
  const low = groups.filter((g) => LOWER.has(g)).length / groups.length
  return up >= 0.6 ? 'upper' : low >= 0.6 ? 'lower' : 'full'
}
