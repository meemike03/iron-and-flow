// Training rules used by both generators, based on published research (see SOURCES).
// Numbers marked "our call" are practical defaults where the research gives a range or no exact answer.
import { EXERCISE_MAP, EXERCISES } from '../data/exercises'

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
export const levelIndex = (level) => Math.max(0, LEVELS.indexOf(level))

export const SOURCES = [
  { label: 'Weekly sets, load and frequency', cite: 'ACSM resistance training position stand, 2026', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823' },
  { label: 'More weekly sets grow more, with diminishing returns', cite: 'Pelland et al., 67 studies', url: 'https://sportrxiv.org/index.php/server/preprint/view/460' },
  { label: 'Rest over 60 seconds for growth', cite: 'Singer et al., 2024', url: 'https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full' },
  { label: 'How close to failure to train', cite: 'Florida Atlantic University, 55 studies', url: 'https://www.fau.edu/newsdesk/articles/muscle-growth-strength-study' },
  { label: 'Recovery takes 24 to 48 hours after hard sets', cite: 'Morán-Navarro et al., 2017', url: 'https://pubmed.ncbi.nlm.nih.gov/28965198/' },
  { label: 'Adding reps works as well as adding weight', cite: 'Plotkin et al., 2022', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903' },
  { label: 'Push-ups can match bench press at equal load', cite: 'Kikuchi & Nakazato, 2017', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5812864' },
  { label: 'Lifting and cardio can be mixed', cite: 'Schumann et al., 43 studies', url: 'https://researchonline.jcu.edu.au/71546/' },
  { label: 'Ruck about every 10 to 14 days', cite: 'Orr et al., 2021', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8069713' },
  { label: 'Space out hard interval days', cite: 'American Council on Exercise, 2025', url: 'https://www.acefitness.org/continuing-education/certified/june-2025/8891/ask-ace-how-to-maximize-your-high-intensity-interval-training-workouts/' },
]

// ---------- Muscles ----------
export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves']
// Small muscles also get work from big lifts, so they need less direct volume (our call).
const SMALL = new Set(['Biceps', 'Triceps', 'Core', 'Calves'])

// Effective sets per muscle for one set: 1 = trained directly, 0.5 = trained indirectly (Pelland's "fractional" count).
const press = { Chest: 1, Triceps: 0.5, Shoulders: 0.5 }
const overhead = { Shoulders: 1, Triceps: 0.5 }
const pull = { Back: 1, Biceps: 0.5 }
const squat = { Quads: 1, Glutes: 0.5 }
const lunge = { Quads: 1, Glutes: 1 }
const hinge = { Hamstrings: 1, Glutes: 0.5 }
const GROWTH = {
  'push-up': press, 'incline-push-up': press, 'archer-push-up': press, 'hand-release-push-up': press,
  'bench-press': press, 'db-bench-press': press, 'db-incline-press': press,
  'diamond-push-up': { Triceps: 1, Chest: 0.5, Shoulders: 0.5 }, dip: { Triceps: 1, Chest: 0.5, Shoulders: 0.5 },
  'bench-dip': { Triceps: 1, Shoulders: 0.5 },
  'pike-push-up': overhead, 'overhead-press': overhead, 'db-shoulder-press': overhead, 'band-overhead-press': overhead,
  'pull-up': pull, 'negative-pull-up': pull, 'inverted-row': pull, 'lat-pulldown': pull, 'barbell-row': pull, 'db-row': pull, 'band-row': pull,
  'chin-up': { Back: 1, Biceps: 1 }, 'muscle-up': { Back: 1, Biceps: 0.5, Triceps: 0.5 },
  'scap-pull': { Back: 0.5 }, 'superman-pull': { Back: 0.5, Glutes: 0.5 },
  'band-face-pull': { Shoulders: 1, Back: 0.5 }, 'band-pull-apart-real': { Shoulders: 0.5, Back: 0.5 },
  'bodyweight-squat': squat, 'goblet-squat': squat, 'barbell-back-squat': squat, 'leg-press': squat, 'pistol-squat': squat, 'step-up': squat,
  'bulgarian-split-squat': lunge, 'walking-lunge': lunge, 'db-walking-lunge': lunge,
  'jump-squat': { Quads: 0.5, Calves: 0.5 }, 'band-squat': { Quads: 0.5, Glutes: 0.5 },
  'glute-bridge': { Glutes: 1, Hamstrings: 0.5 }, 'band-glute-bridge': { Glutes: 1, Hamstrings: 0.5 },
  deadlift: { Hamstrings: 1, Glutes: 1, Back: 0.5 }, 'romanian-deadlift': hinge, 'db-rdl': hinge, 'single-leg-rdl': hinge,
  'band-good-morning': { Hamstrings: 0.5, Glutes: 0.5 }, 'kettlebell-swing': { Hamstrings: 0.5, Glutes: 0.5 },
  'band-lateral-walk': { Glutes: 0.5 }, 'band-monster-walk': { Glutes: 0.5 }, 'band-clamshell': { Glutes: 0.5 },
  'mountain-climber': { Core: 0.5 }, 'standing-knee-drive': {}, 'band-dislocate': {}, 'band-external-rotation': {}, 'cars-shoulder': {}, 'shadow-boxing': {},
}
// Custom exercises and anything not listed above fall back to their muscle group.
const BY_GROUP = {
  Chest: press, Back: pull, 'Upper Back': pull, Shoulders: overhead, Biceps: { Biceps: 1 }, Triceps: { Triceps: 1 },
  Core: { Core: 1 }, Abs: { Core: 1 }, Legs: squat, Quads: { Quads: 1 }, Hamstrings: hinge, Glutes: { Glutes: 1 }, Calves: { Calves: 1 },
  'Posterior Chain': { Hamstrings: 1, Glutes: 1, Back: 0.5 },
}
const legsLight = { Quads: 0.5, Calves: 0.5 }

const STEADY = new Set(['march-in-place', 'step-jack', 'standing-knee-drive', 'shadow-boxing', 'jumping-jack', 'jog-in-place', 'jump-rope', 'jump-rope-alt-foot', 'butt-kicks'])
const SPRINT = new Set(['sprint-interval', 'shuttle-run', 'stair-sprint'])

export const COMPOUND = new Set(['bench-press', 'barbell-back-squat', 'deadlift', 'overhead-press', 'barbell-row', 'romanian-deadlift', 'leg-press', 'lat-pulldown', 'pull-up', 'chin-up', 'negative-pull-up', 'inverted-row', 'dip', 'goblet-squat', 'db-bench-press', 'db-row', 'db-rdl', 'db-shoulder-press', 'db-incline-press', 'bulgarian-split-squat', 'pistol-squat', 'push-up', 'archer-push-up', 'incline-push-up', 'pike-push-up', 'muscle-up', 'hand-release-push-up', 'walking-lunge', 'db-walking-lunge', 'step-up', 'bodyweight-squat'])

/** How an exercise should be dosed: load | body | hold | interval | sprint | steady | ruck | mobility. */
export function kindOf(e) {
  if (e.id === 'ruck-march') return 'ruck'
  if (SPRINT.has(e.id)) return 'sprint'
  if (STEADY.has(e.id)) return 'steady'
  const cat = e.category || EXERCISE_MAP[e.id]?.category
  if (cat === 'Stretch' || (cat === 'Warmup' && e.equipment !== 'Resistance Band')) return 'mobility'
  if (['cars-shoulder', 'ankle-rocks', 'deep-squat-hold'].includes(e.id)) return 'mobility'
  if (cat === 'Cardio' || ['Conditioning', 'Full Body'].includes(e.muscleGroup) || ['mountain-climber', 'skater-jump'].includes(e.id)) return 'interval'
  if (e.type === 'timed') return 'hold'
  return e.equipment === 'Dumbbells' || e.equipment === 'Full Gym' ? 'load' : 'body'
}

/** Muscle-building sets credited per set of this exercise. */
export function growthOf(e) {
  if (GROWTH[e.id]) return GROWTH[e.id]
  if (['mobility', 'interval', 'sprint', 'steady', 'ruck'].includes(kindOf(e))) return {}
  return BY_GROUP[e.muscleGroup] || {}
}

/** Fatigue per set: like growth, but running, jumping and rucking tire the legs too. */
export function fatigueOf(e) {
  const kind = kindOf(e)
  if (kind === 'mobility') return {}
  if (kind === 'ruck') return { Quads: 1, Calves: 1, Glutes: 0.5, Hamstrings: 0.5 }
  if (kind === 'sprint') return { Quads: 0.5, Hamstrings: 0.5, Calves: 0.5 }
  if (kind === 'steady') return {}
  if (kind === 'interval') return e.muscleGroup === 'Full Body' ? { Quads: 0.5, Chest: 0.5, Shoulders: 0.5 } : e.muscleGroup === 'Core' ? { Core: 0.5 } : legsLight
  return growthOf(e)
}

const total = (items, of) => {
  const out = {}
  items.forEach(({ e, sets }) => Object.entries(of(e)).forEach(([m, w]) => { out[m] = (out[m] || 0) + w * sets }))
  return out
}
/** items: [{ e: exercise, sets }] → { muscle: effective sets } */
export const growthSets = (items) => total(items, growthOf)
export const fatigueSets = (items) => total(items, fatigueOf)

// ---------- Weekly volume ----------
// ACSM: about 10 sets per muscle per week for growth. Beginners start just under, advanced go higher (our call).
const WEEKLY = [[8, 10], [10, 12], [12, 15]]
export function weeklyTarget(muscle, level, week = 1) {
  const base = WEEKLY[levelIndex(level)][week >= 3 ? 1 : 0]
  return SMALL.has(muscle) ? Math.round(base * 0.6) : base
}

// Past this many effective sets for one muscle in a session, extra sets mostly add fatigue (our call).
export const SESSION_MUSCLE_CAP = [8, 10, 12]

/** "Stop with about N good reps left": growth is similar 0-5 reps short of failure; beginners stay further away. */
export const REPS_LEFT = ['2 to 4', '1 to 3', '0 to 2']
export const effortCue = (level, workout) => (workout && !workout.exercises.some((x) => !EXERCISE_MAP[x.exerciseId] || ['load', 'body'].includes(kindOf(EXERCISE_MAP[x.exerciseId])))
  ? 'Push the work parts, take the full rest. If your form slips, rest longer.'
  : `Stop most sets with about ${REPS_LEFT[levelIndex(level)]} good reps left. Too easy? Use more weight or a harder version.`)

// ---------- Recovery ----------
export const REST_HOURS = 48
export const HARD_SETS = 3 // fewer effective sets than this counts as light work
const NAME_MAP = Object.fromEntries(EXERCISES.map((e) => [e.name.toLowerCase(), e]))

/** Muscles that did real work too recently: { muscle: { hours, sets } }. 48 h, or 72 h after a session rated Brutal or a ruck. */
export function soreMuscles(history = [], now = Date.now()) {
  const out = {}
  history.forEach((h) => {
    if (['Warmup', 'Stretch'].includes(h.category)) return
    const t = h.completedAt ? Date.parse(h.completedAt) : Date.parse(`${h.date}T12:00:00`)
    const hours = (now - t) / 36e5
    if (!(hours >= 0 && hours < 72)) return
    const items = (h.exercises || [])
      .filter((le) => !le.section || le.section === 'Main')
      .map((le) => ({ e: EXERCISE_MAP[le.exerciseId] || NAME_MAP[(le.name || '').toLowerCase()] || { id: 'custom', muscleGroup: le.muscleGroup, type: le.type, equipment: 'None' }, sets: le.sets?.length || 0 }))
    const window = h.rating === 'brutal' || items.some((i) => i.e.id === 'ruck-march') ? 72 : REST_HOURS
    if (hours >= window) return
    Object.entries(fatigueSets(items)).forEach(([m, sets]) => {
      const o = out[m]
      out[m] = { hours: Math.min(hours, o?.hours ?? Infinity), sets: sets + (o?.sets || 0) }
    })
  })
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v.sets >= HARD_SETS))
}

/** True when the exercise's main muscle still needs rest. */
export const hitsSore = (e, sore) => Object.entries(fatigueOf(e)).some(([m, w]) => sore[m] && (w >= 1 || (w >= 0.5 && !growthOf(e)[m])))

// ---------- Rules per routine (used by the planner) ----------
export const HARD_INTERVAL = new Set(['card-hiit-sprint', 'card-engine', 'card-bw-burn', 'oth-hiit', 'mil-grit'])
export const HARD_PER_WEEK = [2, 2, 3]
export const RUCK_GAP_DAYS = 10
/** Types that build muscle; weekly set targets only make sense when one of these is picked. */
export const MUSCLE_TYPES = ['Weights', 'Calisthenics']

export const joinWords = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`)
