// The workout in progress, kept on this device so a reload or a closed app doesn't lose ticked sets.
const KEY = 'ironflow:activeSession'
const MAX_AGE = 24 * 3600e3
const IDLE = 15 * 60e3 // a longer gap than this doesn't count as training time

export function saveSession(session) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...session, savedAt: Date.now() })) } catch { /* storage full or blocked */ }
}

export function clearSession() {
  try { localStorage.removeItem(KEY) } catch { /* storage blocked */ }
}

const isSession = (s) => !!s && typeof s === 'object'
  && ['active', 'finish'].includes(s.stage)
  && !!s.workout?.title && Array.isArray(s.workout.exercises)
  && Array.isArray(s.exercises) && s.exercises.length > 0 && s.exercises.every((e) => e?.name && Array.isArray(e.sets))
  && Number.isFinite(s.startedAt) && Number.isFinite(s.savedAt)

/** The saved workout, or null when there is none, it's damaged, or it's over a day old. */
export function readSession(now = Date.now()) {
  let s
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
  if (!isSession(s) || now - s.savedAt > MAX_AGE) return null
  const away = now - s.savedAt
  return away > IDLE ? { ...s, startedAt: s.startedAt + away } : s
}
