// "I only have X minutes": builds a one-off workout from the exercise database that fits a time budget.
import { EXERCISES } from '../data/exercises'
import { estimateMinutes, resolveItem, shuffle, uid } from './utils'
import { stretchFor, warmupFor } from './planner'

export const DURATIONS = [10, 15, 20, 30, 45, 60, 75, 90]
export const EQUIPMENT_OPTIONS = [
  { value: 'None', label: 'None (Bodyweight)' },
  { value: 'Resistance Band', label: 'Resistance Bands' },
  { value: 'Dumbbells', label: 'Dumbbells' },
  { value: 'Pull-up Bar', label: 'Pull-Up Bar' },
  { value: 'Full Gym', label: 'Full Gym' },
]
export const FOCUS_OPTIONS = ['Full Body', 'Upper Body', 'Lower Body', 'Core', 'Cardio', 'Calisthenics', 'Military / Grit']

const UPPER = ['Chest', 'Back', 'Upper Back', 'Shoulders', 'Biceps', 'Triceps', 'Grip']
const LOWER = ['Legs', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Posterior Chain', 'Hips']
const CORE = ['Core', 'Abs']
const COMPOUND = new Set(['bench-press', 'barbell-back-squat', 'deadlift', 'overhead-press', 'barbell-row', 'romanian-deadlift', 'leg-press', 'pull-up', 'chin-up', 'dip', 'goblet-squat', 'db-bench-press', 'db-row', 'db-rdl', 'db-shoulder-press', 'db-incline-press', 'bulgarian-split-squat', 'pistol-squat', 'push-up', 'muscle-up', 'hand-release-push-up', 'burpee', 'eight-count-bodybuilder', 'kettlebell-swing', 'walking-lunge', 'db-walking-lunge', 'step-up'])

// Movement slots so a session is balanced instead of five chest exercises in a row.
const slotOf = (e) => {
  if (e.category === 'Cardio' || e.muscleGroup === 'Conditioning' || e.muscleGroup === 'Full Body') return 'cardio'
  if (CORE.includes(e.muscleGroup)) return 'core'
  if (LOWER.includes(e.muscleGroup)) return 'lower'
  if (['Back', 'Upper Back', 'Biceps', 'Grip'].includes(e.muscleGroup)) return 'pull'
  if (UPPER.includes(e.muscleGroup)) return 'push'
  return 'other'
}
const ROTATION = {
  'Full Body': ['lower', 'push', 'pull', 'core', 'lower', 'push', 'pull', 'cardio'],
  'Upper Body': ['push', 'pull', 'push', 'pull', 'core'],
  'Lower Body': ['lower', 'lower', 'core', 'lower'],
  Core: ['core', 'core', 'cardio', 'core'],
  Cardio: ['cardio', 'cardio', 'lower', 'cardio', 'core'],
  Calisthenics: ['push', 'lower', 'pull', 'core', 'push', 'lower'],
  'Military / Grit': ['cardio', 'push', 'core', 'lower', 'pull', 'cardio'],
}

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']

function candidates(focus, equipment, level) {
  const have = new Set(['None', ...equipment])
  const lvl = Math.max(0, LEVELS.indexOf(level))
  return EXERCISES.filter((e) => {
    if (!have.has(e.equipment)) return false
    // Stay within the user's level (beginners also skip the hardest intermediate skills by default).
    if (LEVELS.indexOf(e.difficulty) > Math.max(1, lvl)) return false
    if (lvl === 0 && e.difficulty === 'Intermediate' && Math.random() < 0.5) return false
    if (e.category === 'Stretch') return false
    // Warmup moves only count when they're band work (useful as accessories).
    if (e.category === 'Warmup' && e.style !== 'band') return false
    const s = slotOf(e)
    switch (focus) {
      case 'Upper Body': return s === 'push' || s === 'pull' || (s === 'core' && e.category !== 'Warmup')
      case 'Lower Body': return s === 'lower' || s === 'core'
      case 'Core': return s === 'core' || e.id === 'mountain-climber' || e.id === 'bear-crawl'
      case 'Cardio': return s === 'cardio' || e.category === 'Cardio' || ['jump-squat', 'skater-jump', 'mountain-climber', 'high-knees', 'jumping-jack'].includes(e.id)
      case 'Calisthenics': return e.category === 'Calisthenics' || (e.equipment === 'None' && s === 'core')
      case 'Military / Grit': return e.category === 'Military' || ['burpee', 'squat-thrust', 'mountain-climber', 'push-up', 'sit-up'].includes(e.id)
      default: return true
    }
  })
}

// Time-scaling tiers from the spec.
function tierFor(mainMinutes) {
  if (mainMinutes <= 20) return { min: 3, max: 5, sets: 3, compoundSets: 3, rest: 35, timedRest: 20, finisher: false }
  if (mainMinutes <= 45) return { min: 5, max: 7, sets: 3, compoundSets: 4, rest: 60, timedRest: 30, finisher: false }
  return { min: 7, max: 10, sets: 4, compoundSets: 5, rest: 75, timedRest: 40, compoundRest: 90, finisher: true }
}

const itemSeconds = (it, type) => it.sets * ((type === 'timed' ? it.repsOrSeconds : it.repsOrSeconds * 4) + it.restSeconds) + 15

function makeItem(e, tier, isCompound) {
  const timed = e.type === 'timed'
  const sets = isCompound ? tier.compoundSets : tier.sets
  const reps = timed
    ? Math.max(20, Math.min(60, e.defaultRepsOrSeconds))
    : isCompound && tier.compoundRest && ['Full Gym', 'Dumbbells'].includes(e.equipment) ? Math.max(5, Math.min(e.defaultRepsOrSeconds, 8))
      : e.equipment === 'None' || e.equipment === 'Pull-up Bar' ? e.defaultRepsOrSeconds : Math.max(8, e.defaultRepsOrSeconds)
  const rest = timed ? tier.timedRest : isCompound && tier.compoundRest ? tier.compoundRest : tier.rest
  return { exerciseId: e.id, sets, repsOrSeconds: reps, restSeconds: rest }
}

const routineMinutes = (w, lookup) => (w ? estimateMinutes(w, lookup) : 0)

/**
 * Returns a workout object (not saved anywhere) that fits `minutes` including the attached warmup/stretch.
 * `lookup` resolves routine ids (warmups/stretches) to workouts.
 */
export function generateQuick({ minutes, equipment = [], focus = 'Full Body', warmup = 'regular', stretch = 'regular', level = 'Intermediate', lookup }) {
  const focusTag = focus === 'Upper Body' ? 'upper' : focus === 'Lower Body' ? 'lower' : 'full'
  const probe = { focus: focusTag, exercises: [] }
  let warm = lookup(warmupFor(warmup, probe))
  let cool = lookup(stretchFor(stretch, probe))
  // Short sessions use the 5-minute versions so the warmup and stretch don't eat the whole workout.
  if (minutes <= 30) {
    if (warm && warmup === 'regular') warm = lookup('wu-5min') || warm
    if (cool && stretch === 'regular') cool = lookup('st-5min') || cool
  }
  const extra = routineMinutes(warm, lookup) + routineMinutes(cool, lookup)
  const budget = Math.max(Math.ceil(minutes * 0.5), minutes - extra) * 60
  const tier = tierFor(budget / 60)

  const pool = shuffle(candidates(focus, equipment, level))
  const bySlot = {}
  pool.forEach((e) => { (bySlot[slotOf(e)] ||= []).push(e) })
  // Heavier/compound moves first in each slot when the session is long enough for them.
  // If the user picked gear and unticked bodyweight, lean on the gear first.
  const preferGear = equipment.length > 0 && !equipment.includes('None')
  const score = (e) => Number(COMPOUND.has(e.id)) + (preferGear && e.equipment !== 'None' ? 2 : 0)
  Object.values(bySlot).forEach((list) => list.sort((a, b) => score(b) - score(a)))
  const rotation = ROTATION[focus] || ROTATION['Full Body']

  const picked = []
  const used = new Set()
  let seconds = 0
  for (let i = 0; picked.length < tier.max && i < 60; i++) {
    const slot = rotation[i % rotation.length]
    let list = (bySlot[slot] || []).filter((e) => !used.has(e.id))
    if (!list.length) list = pool.filter((e) => !used.has(e.id))
    if (!list.length) break
    const e = list[0]
    const compound = COMPOUND.has(e.id) && picked.length < 3
    const item = makeItem(e, tier, compound)
    const s = itemSeconds(item, e.type)
    if (seconds + s > budget && picked.length >= tier.min) break
    picked.push({ item, e })
    used.add(e.id)
    seconds += s
  }

  // Long sessions get a short conditioning finisher if there's room.
  if (tier.finisher) {
    const fin = pool.find((e) => !used.has(e.id) && (slotOf(e) === 'cardio' || e.category === 'Cardio') && e.type === 'timed')
    if (fin) {
      const item = { exerciseId: fin.id, sets: 3, repsOrSeconds: 30, restSeconds: 15 }
      const s = itemSeconds(item, fin.type)
      if (seconds + s <= budget) { picked.push({ item, e: fin, finisher: true }); seconds += s }
    }
  }

  // Fill leftover time with extra sets (main lifts first), or trim sets if we ran over.
  for (let guard = 0; guard < 40 && budget - seconds > 60; guard++) {
    const target = picked.filter((p) => !p.finisher && p.item.sets < 6).sort((a, b) => a.item.sets - b.item.sets)[0]
    if (!target) break
    const per = itemSeconds({ ...target.item, sets: 1 }, target.e.type) - 15
    if (seconds + per > budget + 30) break
    target.item.sets++
    seconds += per
  }
  for (let guard = 0; guard < 40 && seconds > budget + 60; guard++) {
    const target = picked.filter((p) => p.item.sets > 2).sort((a, b) => b.item.sets - a.item.sets)[0]
    if (!target) break
    const per = itemSeconds({ ...target.item, sets: 1 }, target.e.type) - 15
    target.item.sets--
    seconds -= per
  }

  const allBodyweight = picked.every((p) => p.e.equipment === 'None')
  return {
    id: `quick-${uid()}`,
    title: `Quick ${minutes}-Min ${focus}`,
    category: focus === 'Cardio' ? 'Cardio' : focus === 'Calisthenics' ? 'Calisthenics' : focus === 'Military / Grit' ? 'Military' : 'Other',
    subcategory: 'Quick Generator',
    difficulty: 'Intermediate',
    description: allBodyweight ? 'Generated for your time. No equipment needed.' : 'Generated for your time and equipment.',
    focus: focusTag,
    quick: true,
    exercises: picked.map((p) => p.item),
    warmupId: warm?.id || null,
    cooldownId: cool?.id || null,
    extraMinutes: extra,
  }
}

const FOCUS_FOR_CATEGORY = { Cardio: 'Cardio', Military: 'Military / Grit', Calisthenics: 'Calisthenics' }

/**
 * Scales an existing routine so its main part fits `mainMinutes`: adjusts sets and rest to the time tier,
 * drops trailing exercises when it runs long, and adds matching exercises when it's too short.
 * Keeps the routine's id and title. Used by the auto-plan's session length.
 */
export function fitToTime(workout, mainMinutes, level = 'Intermediate') {
  const budget = mainMinutes * 60
  const tier = tierFor(mainMinutes)
  const items = workout.exercises.map((raw) => {
    const r = resolveItem(raw)
    const rest = r.restSeconds > 0 ? (r.type === 'timed' ? tier.timedRest : tier.rest) : 0
    return { raw: { ...raw, restSeconds: rest }, type: r.type, equipment: r.equipment, id: r.id }
  })
  const secs = (it) => itemSeconds({ sets: Number(it.raw.sets) || 1, repsOrSeconds: Number(it.raw.repsOrSeconds) || 1, restSeconds: it.raw.restSeconds }, it.type)
  const perSet = (it) => secs({ ...it, raw: { ...it.raw, sets: 1 } }) - 15
  const total = () => items.reduce((n, it) => n + secs(it), 0)

  // Filler exercises in the same style, using only equipment the routine already uses.
  const focus = workout.focus === 'upper' ? 'Upper Body' : workout.focus === 'lower' ? 'Lower Body' : FOCUS_FOR_CATEGORY[workout.category] || 'Full Body'
  const gear = [...new Set(items.map((it) => it.equipment))].filter((e) => e !== 'None')
  let pool = null
  const addFiller = () => {
    pool ||= shuffle(candidates(focus, gear, level))
    const used = new Set(items.map((it) => it.id))
    const e = pool.find((x) => !used.has(x.id))
    if (!e) return false
    const item = makeItem(e, tier, false)
    items.push({ raw: item, type: e.type, equipment: e.equipment, id: e.id })
    return true
  }
  const addSet = (cap) => {
    const t = items.filter((it) => (Number(it.raw.sets) || 1) < cap).sort((a, b) => a.raw.sets - b.raw.sets)[0]
    if (!t || total() + perSet(t) > budget + 30) return false
    t.raw = { ...t.raw, sets: (Number(t.raw.sets) || 1) + 1 }
    return true
  }

  // Too long: fewer sets first, then drop exercises from the end.
  const shrink = () => { for (let g = 0; g < 200 && total() > budget + 60; g++) {
    const t = items.filter((it) => (Number(it.raw.sets) || 1) > 2).sort((a, b) => b.raw.sets - a.raw.sets)[0]
    const t1 = items.filter((it) => (Number(it.raw.sets) || 1) > 1).sort((a, b) => b.raw.sets - a.raw.sets)[0]
    if (t) t.raw = { ...t.raw, sets: t.raw.sets - 1 }
    else if (items.length > tier.min) items.pop()
    else if (t1) t1.raw = { ...t1.raw, sets: t1.raw.sets - 1 }
    else break
  } }
  shrink()
  // Too short: more exercises up to the tier's minimum, then sets, then more exercises, then more sets.
  for (let g = 0; g < 20 && items.length < tier.min && total() < budget - 60; g++) if (!addFiller()) break
  for (let g = 0; g < 60 && total() < budget - 60; g++) if (!addSet(tier.compoundSets)) break
  for (let g = 0; g < 20 && items.length < tier.max && total() < budget - 120; g++) {
    if (!addFiller()) break
    if (total() > budget + 60) { items.pop(); break }
  }
  for (let g = 0; g < 60 && total() < budget - 60; g++) if (!addSet(6)) break
  shrink()

  return { ...workout, exercises: items.map((it) => it.raw), fittedMinutes: mainMinutes }
}

/** Main-workout budget once the warmup and stretch are taken out of the session length. */
export const mainBudget = (minutes, extraMinutes) => Math.max(Math.ceil(minutes * 0.5), minutes - extraMinutes)
