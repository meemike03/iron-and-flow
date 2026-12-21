import { mergeRecords } from './pro'
// Merge two data snapshots (local + cloud) without losing anything from either side.

const byId = (a = [], b = []) => {
  const m = new Map()
  ;[...b, ...a].forEach((x) => x && x.id && m.set(x.id, { ...m.get(x.id), ...x }))
  return [...m.values()]
}

function mergeSchedule(a = {}, b = {}) {
  const out = {}
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach((k) => {
    const merged = new Map()
    ;[...(b[k] || []), ...(a[k] || [])].forEach((e) => {
      const prev = merged.get(e.id)
      // A completed entry always wins over a planned one.
      merged.set(e.id, prev?.status === 'done' ? prev : e)
    })
    const list = [...merged.values()]
    if (list.length) out[k] = list
  })
  return out
}

function mergeStreak(a, b) {
  if (!a) return b
  if (!b) return a
  const latest = (a.lastWorkoutDate || '') >= (b.lastWorkoutDate || '') ? a : b
  return { ...latest, best: Math.max(a.best || 0, b.best || 0) }
}

function mergeNotes(a = {}, b = {}) {
  const out = { ...b }
  Object.entries(a).forEach(([k, v]) => { if (!out[k] || (v?.updatedAt || 0) >= (out[k]?.updatedAt || 0)) out[k] = v })
  return out
}

/** `local` wins on ties for profile; lists are unioned. */
export function mergeData(local = {}, remote = {}) {
  const deletedIds = [...new Set([...(local.deletedIds || []), ...(remote.deletedIds || [])])].slice(-3000)
  const gone = new Set(deletedIds)
  const keep = (x) => !gone.has(x.id)
  const history = byId(local.completedHistory, remote.completedHistory)
    .sort((x, y) => (y.completedAt || y.date || '').localeCompare(x.completedAt || x.date || ''))
  const lp = local.profile || {}
  const rp = remote.profile || {}
  let profile
  if (rp.onboarded && !lp.onboarded) profile = rp
  else if (lp.onboarded && !rp.onboarded) profile = lp
  else profile = (rp.updatedAt || 0) > (lp.updatedAt || 0) ? rp : lp
  const schedule = mergeSchedule(local.scheduledWorkouts, remote.scheduledWorkouts)
  Object.keys(schedule).forEach((k) => {
    schedule[k] = schedule[k].filter(keep)
    if (!schedule[k].length) delete schedule[k]
  })
  return {
    profile,
    scheduledWorkouts: schedule,
    completedHistory: history.filter(keep),
    customWorkouts: byId(local.customWorkouts, remote.customWorkouts).filter(keep),
    userStreak: mergeStreak(local.userStreak, remote.userStreak),
    deletedIds,
    personalRecords: mergeRecords(local.personalRecords, remote.personalRecords),
    exerciseNotes: mergeNotes(local.exerciseNotes, remote.exerciseNotes),
  }
}
