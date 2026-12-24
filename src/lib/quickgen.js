// "I only have X minutes": builds a one-off workout from the exercise database that fits a time budget,
// dosed for the user's level and built around the muscles that have recovered.
import { estimateMinutes, shuffle, uid } from './utils'
import { stretchFor, warmupFor } from './planner'
import { candidates, dose, itemSeconds, slotOf } from './prescribe'
import { COMPOUND, RUCK_GAP_DAYS, fatigueOf, growthOf, hitsSore, joinWords, kindOf, levelIndex, soreMuscles } from './science'

export const DURATIONS = [10, 15, 20, 30, 45, 60, 75, 90]
export const EQUIPMENT_OPTIONS = [
  { value: 'None', label: 'None (Bodyweight)' },
  { value: 'Resistance Band', label: 'Resistance Bands' },
  { value: 'Dumbbells', label: 'Dumbbells' },
  { value: 'Pull-up Bar', label: 'Pull-Up Bar' },
  { value: 'Full Gym', label: 'Full Gym' },
]
export const FOCUS_OPTIONS = ['Full Body', 'Upper Body', 'Lower Body', 'Core', 'Cardio', 'Calisthenics', 'Military / Grit']

const ROTATION = {
  'Full Body': ['lower', 'push', 'pull', 'core', 'lower', 'push', 'pull', 'cardio'],
  'Upper Body': ['push', 'pull', 'push', 'pull', 'core'],
  'Lower Body': ['lower', 'lower', 'core', 'lower'],
  Core: ['core', 'core', 'cardio', 'core'],
  Cardio: ['cardio', 'cardio', 'lower', 'cardio', 'core'],
  Calisthenics: ['push', 'lower', 'pull', 'core', 'push', 'lower'],
  'Military / Grit': ['cardio', 'push', 'core', 'lower', 'pull', 'cardio'],
}
const MAX_EXERCISES = [5, 7, 12] // by session size
const SET_CAP = [3, 4, 5]
const HARD_CARDIO = ['interval', 'sprint']

const routineMinutes = (w, lookup) => (w ? estimateMinutes(w, lookup) : 0)

/**
 * Returns a workout object (not saved anywhere) that fits `minutes` including the attached warmup/stretch.
 * `lookup` resolves routine ids (warmups/stretches) to workouts. `history` is the completed-workout log.
 */
export function generateQuick({ minutes, equipment = [], focus = 'Full Body', warmup = 'regular', stretch = 'regular', level = 'Intermediate', history = [], now = Date.now(), lookup }) {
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
  const mainMinutes = Math.max(Math.ceil(minutes * 0.5), minutes - extra)
  const budget = mainMinutes * 60
  const cap = SET_CAP[levelIndex(level)]
  const maxCount = MAX_EXERCISES[mainMinutes <= 20 ? 0 : mainMinutes <= 45 ? 1 : 2]

  // Rested muscles only, unless that leaves too little for the focus they asked for.
  const sore = soreMuscles(history, now)
  const steadyMoves = () => candidates('Full Body', [], level).filter((e) => kindOf(e) === 'steady')
  // Rucks take 20+ minutes and need about 10 days between them, so they only show up in long military sessions.
  const ruckOk = focus === 'Military / Grit' && mainMinutes > 45 && !history.some((h) => now - Date.parse(h.completedAt || `${h.date}T12:00:00`) < RUCK_GAP_DAYS * 864e5 && (h.exercises || []).some((e) => e.exerciseId === 'ruck-march'))
  const everything = candidates(focus, equipment, level).filter((e) => kindOf(e) !== 'ruck' || ruckOk)
  const rested = everything.filter((e) => !hitsSore(e, sore))
  const mainSlots = new Set(focus === 'Core' ? ['core'] : focus === 'Lower Body' ? ['lower'] : focus === 'Upper Body' ? ['push', 'pull'] : ['push', 'pull', 'lower', 'cardio'])
  const canSkip = rested.filter((e) => mainSlots.has(slotOf(e))).length >= 3
  const pool = shuffle(canSkip ? rested : everything)
  const easy = !canSkip && everything.some((e) => hitsSore(e, sore))

  const bySlot = {}
  pool.forEach((e) => { (bySlot[slotOf(e)] ||= []).push(e) })
  // If the user picked gear and unticked bodyweight, lean on the gear first.
  const preferGear = equipment.length > 0 && !equipment.includes('None')
  const rotation = ROTATION[focus] || ROTATION['Full Body']
  const picked = []
  const used = new Set()
  const done = {} // effective sets per muscle so far, so picks spread out instead of repeating
  // Compound moves and untrained muscles first.
  const score = (e) => {
    const main = Object.entries(growthOf(e)).filter(([, w]) => w >= 1).map(([m]) => done[m] || 0)
    const fresh = main.length ? -Math.min(...main) : -1
    return fresh + (COMPOUND.has(e.id) ? 2 : 0) + (preferGear && e.equipment !== 'None' ? 4 : 0) + (easy && !hitsSore(e, sore) ? 6 : 0)
  }
  const make = (e) => {
    const item = { exerciseId: e.id, ...dose(e, null, { level, endurance: focus === 'Military / Grit' }) }
    if (hitsSore(e, sore)) item.sets = Math.max(1, item.sets - 1)
    // Very short sessions: tighter rests keep more work in, at a small cost.
    if (mainMinutes <= 20) {
      item.restSeconds = Math.min(item.restSeconds, mainMinutes <= 12 ? 45 : 60)
      item.sets = Math.min(item.sets, mainMinutes <= 6 ? 1 : 2)
    }
    return item
  }
  const addSets = (e, n) => Object.entries(fatigueOf(e)).forEach(([m, w]) => { done[m] = (done[m] || 0) + w * n })

  let seconds = 0
  for (let i = 0; picked.length < maxCount && i < 60; i++) {
    let list = (bySlot[rotation[i % rotation.length]] || []).filter((e) => !used.has(e.id))
    if (!list.length) list = pool.filter((e) => !used.has(e.id) && (focus !== 'Full Body' || slotOf(e) !== 'cardio'))
    if (!list.length) break
    const e = [...list].sort((a, b) => score(b) - score(a))[0]
    const item = make(e)
    const s = itemSeconds(item, e.type)
    if (seconds + s > budget + 30 && picked.length >= 2) {
      // Doesn't fit at full sets: take a shorter version if at least 2 sets fit, otherwise stop.
      const per = (s - 15) / item.sets
      const n = Math.floor((budget + 30 - seconds - 15) / per)
      if (n < Math.min(2, item.sets)) break
      item.sets = n
    }
    picked.push({ item, e })
    used.add(e.id)
    addSets(e, item.sets)
    seconds += itemSeconds(item, e.type)
  }

  // Leftover time goes to extra sets on rested muscles, never past the level's cap.
  const perSet = (p) => itemSeconds({ ...p.item, sets: 1 }, p.e.type) - 15
  for (let guard = 0; guard < 80; guard++) {
    const t = picked.filter((p) => p.item.sets < (HARD_CARDIO.includes(kindOf(p.e)) || kindOf(p.e) === 'steady' ? 6 : cap) && !hitsSore(p.e, sore) && seconds + perSet(p) <= budget + 30)
      .sort((a, b) => a.item.sets - b.item.sets)[0]
    if (!t) break
    t.item.sets++
    seconds += perSet(t)
  }
  for (let guard = 0; guard < 40 && seconds > budget + 60; guard++) {
    const t = [...picked].filter((p) => p.item.sets > 1).sort((a, b) => b.item.sets - a.item.sets)[0]
    if (!t) break
    t.item.sets--
    seconds -= perSet(t)
  }
  // Still room in a long session: more exercises rather than endless sets of the same ones.
  if (mainMinutes > 45) {
    for (const e of [...pool].sort((a, b) => score(b) - score(a))) {
      if (seconds > budget - 240 || picked.length >= 16) break
      if (used.has(e.id)) continue
      const item = make(e)
      const s = itemSeconds(item, e.type)
      if (seconds + s > budget + 30) continue
      picked.push({ item, e }); used.add(e.id); addSets(e, item.sets); seconds += s
    }
  }

  // A long session on a small focus runs out of useful sets: finish with easy cardio instead of junk volume.
  if (seconds < budget - 240) {
    for (const e of shuffle(steadyMoves())) {
      if (seconds > budget - 120) break
      if (used.has(e.id)) continue
      const item = { exerciseId: e.id, ...dose(e, null, { level }) }
      item.sets = Math.min(6, Math.floor((budget - seconds - 15) / ((itemSeconds(item, e.type) - 15) / item.sets)))
      if (item.sets < 1) break
      picked.push({ item, e }); used.add(e.id); seconds += itemSeconds(item, e.type)
    }
  }

  const soreNames = Object.keys(sore).filter((m) => everything.some((e) => (fatigueOf(e)[m] || 0) >= 0.5))
  const allBodyweight = picked.every((p) => p.e.equipment === 'None')
  return {
    id: `quick-${uid()}`,
    title: `Quick ${minutes}-Min ${focus}`,
    category: focus === 'Cardio' ? 'Cardio' : focus === 'Calisthenics' ? 'Calisthenics' : focus === 'Military / Grit' ? 'Military' : 'Other',
    subcategory: 'Quick Generator',
    difficulty: level,
    description: allBodyweight ? 'Generated for your time. No equipment needed.' : 'Generated for your time and equipment.',
    focus: focusTag,
    quick: true,
    exercises: picked.map((p) => p.item),
    warmupId: warm?.id || null,
    cooldownId: cool?.id || null,
    extraMinutes: extra,
    recoveryNote: !soreNames.length ? null
      : easy ? `${joinWords(soreNames)} trained in the last 2 to 3 days, so this is a lighter version. A different focus would let ${soreNames.length > 1 ? 'them' : 'it'} recover.`
        : `Working around ${joinWords(soreNames)}, trained in the last 2 to 3 days.`,
  }
}
