import { createContext, useCallback, useContext, useMemo } from 'react'
import { BUILT_IN_WORKOUTS } from '../data/workouts'
import { useLocalStorage, isArray, isPlainObject } from './useLocalStorage'
import { addDays, dateKey, parseKey, startOfWeek, todayKey, uid } from '../lib/utils'
import { updateRecords } from '../lib/pro'
import { clearSession } from '../lib/session'
import { setOwner } from '../lib/owner'

const AppDataContext = createContext(null)

const EMPTY_STREAK = { current: 0, best: 0, lastWorkoutDate: null }
const isStreak = (v) => isPlainObject(v) && typeof v.current === 'number' && typeof v.best === 'number'
const isSchedule = (v) => isPlainObject(v) && Object.values(v).every(isArray)
const isWorkoutList = (v) => isArray(v) && v.every((w) => isPlainObject(w) && w.id && isArray(w.exercises))
const isHistory = (v) => isArray(v) && v.every((h) => isPlainObject(h) && h.date)
export const DEFAULT_PROFILE = { name: '', goal: 'Balanced', level: 'Beginner', daysPerWeek: 4, unit: 'lb', theme: 'dark', warmupStyle: 'regular', stretchStyle: 'regular', planTypes: null, onboarded: false }
export const EMPTY_SNAPSHOT = {
  profile: DEFAULT_PROFILE, scheduledWorkouts: {}, completedHistory: [], customWorkouts: [], userStreak: EMPTY_STREAK,
  deletedIds: [], resetAt: 0, personalRecords: {}, exerciseNotes: {},
}
const isProfile = (v) => isPlainObject(v) && typeof v.name === 'string'

export function AppDataProvider({ children }) {
  // The four persisted stores from the plan.
  const [scheduledWorkouts, setScheduledRaw] = useLocalStorage('scheduledWorkouts', {}, isSchedule)
  const [completedHistory, setHistory] = useLocalStorage('completedHistory', [], isHistory)
  const [customWorkouts, setCustom] = useLocalStorage('customWorkouts', [], isWorkoutList)
  const [userStreak, setStreak] = useLocalStorage('userStreak', EMPTY_STREAK, isStreak)
  const [storedProfile, setProfile] = useLocalStorage('profile', DEFAULT_PROFILE, isProfile)
  const [deletedIds, setDeletedIds] = useLocalStorage('deletedIds', [], isArray)
  const [resetAt, setResetAt] = useLocalStorage('resetAt', 0, Number.isFinite) // last "Reset all data" while logged in
  const [personalRecords, setRecords] = useLocalStorage('personalRecords', {}, isPlainObject)
  const [muted, setMuted] = useLocalStorage('muted', false, (v) => typeof v === 'boolean')
  // Sticky per-exercise notes: { [exerciseKey]: { text, updatedAt } }. Empty text = deleted (kept so sync doesn't resurrect it).
  const [exerciseNotes, setNotes] = useLocalStorage('=ironAndFlow_exerciseNotes', {}, isPlainObject)
  const setExerciseNote = useCallback((key, text) => {
    setNotes((prev) => ({ ...prev, [key]: { text: String(text || '').trim().slice(0, 200), updatedAt: Date.now() } }))
  }, [setNotes])
  const tombstone = useCallback((ids) => {
    if (!ids.length) return
    setDeletedIds((prev) => [...new Set([...prev, ...ids])].slice(-3000))
  }, [setDeletedIds])
  const profile = useMemo(() => ({ ...DEFAULT_PROFILE, ...storedProfile }), [storedProfile])
  const updateProfile = useCallback((patch) => setProfile((p) => ({ ...DEFAULT_PROFILE, ...p, ...patch, updatedAt: Date.now() })), [setProfile])

  // ---------- Backup / restore ----------
  const exportData = useCallback(() => JSON.stringify({
    app: 'iron-and-flow', version: 1, exportedAt: new Date().toISOString(),
    profile, scheduledWorkouts, completedHistory, customWorkouts, userStreak, personalRecords, exerciseNotes,
  }), [profile, scheduledWorkouts, completedHistory, customWorkouts, userStreak, personalRecords, exerciseNotes])

  const importData = useCallback((text) => {
    let d
    try { d = JSON.parse(text) } catch { return 'That doesn\'t look like an Iron & Flow backup.' }
    if (!isPlainObject(d) || d.app !== 'iron-and-flow') return 'That doesn\'t look like an Iron & Flow backup.'
    if (d.profile && isProfile(d.profile)) setProfile({ ...DEFAULT_PROFILE, ...d.profile, onboarded: true })
    if (isSchedule(d.scheduledWorkouts)) setScheduledRaw(d.scheduledWorkouts)
    if (isHistory(d.completedHistory)) setHistory(d.completedHistory)
    if (isWorkoutList(d.customWorkouts)) setCustom(d.customWorkouts)
    if (isStreak(d.userStreak)) setStreak(d.userStreak)
    if (isPlainObject(d.personalRecords)) setRecords(d.personalRecords)
    if (isPlainObject(d.exerciseNotes)) setNotes(d.exerciseNotes)
    return null
  }, [setProfile, setScheduledRaw, setHistory, setCustom, setStreak, setRecords, setNotes])

  // ---------- Cloud sync helpers ----------
  const snapshot = useMemo(() => ({
    profile: storedProfile, scheduledWorkouts, completedHistory, customWorkouts, userStreak, deletedIds, resetAt, personalRecords, exerciseNotes,
  }), [storedProfile, scheduledWorkouts, completedHistory, customWorkouts, userStreak, deletedIds, resetAt, personalRecords, exerciseNotes])

  const applySnapshot = useCallback((d) => {
    if (isProfile(d.profile)) setProfile({ ...DEFAULT_PROFILE, ...d.profile })
    if (isSchedule(d.scheduledWorkouts)) setScheduledRaw(d.scheduledWorkouts)
    if (isHistory(d.completedHistory)) setHistory(d.completedHistory)
    if (isWorkoutList(d.customWorkouts)) setCustom(d.customWorkouts)
    if (isStreak(d.userStreak)) setStreak(d.userStreak)
    if (isArray(d.deletedIds)) setDeletedIds(d.deletedIds)
    if (Number.isFinite(d.resetAt)) setResetAt(d.resetAt)
    if (isPlainObject(d.personalRecords)) setRecords(d.personalRecords)
    if (isPlainObject(d.exerciseNotes)) setNotes(d.exerciseNotes)
  }, [setProfile, setScheduledRaw, setHistory, setCustom, setStreak, setDeletedIds, setResetAt, setRecords, setNotes])

  // Empties this device. `everywhere` also tells the next sync to drop the cloud copy and other devices' older data.
  const resetAll = useCallback(({ everywhere = false } = {}) => {
    clearSession()
    if (!everywhere) setOwner(null)
    applySnapshot({ ...EMPTY_SNAPSHOT, resetAt: everywhere ? Math.max(Date.now(), resetAt + 1) : 0 })
  }, [applySnapshot, resetAt])

  // Records removed entry ids so a sync with another device doesn't bring them back.
  const setScheduled = useCallback((updater) => {
    setScheduledRaw((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      const nextIds = new Set(Object.values(next).flat().map((e) => e.id))
      const removed = Object.values(prev).flat().map((e) => e.id).filter((id) => !nextIds.has(id))
      if (removed.length) queueMicrotask(() => tombstone(removed))
      return next
    })
  }, [setScheduledRaw, tombstone])

  const allWorkouts = useMemo(() => [...customWorkouts, ...BUILT_IN_WORKOUTS], [customWorkouts])
  const workoutMap = useMemo(() => Object.fromEntries(allWorkouts.map((w) => [w.id, w])), [allWorkouts])
  const getWorkout = useCallback((id) => workoutMap[id], [workoutMap])

  // ---------- Schedule ----------
  const scheduleWorkout = useCallback((key, workoutId) => {
    setScheduled((prev) => {
      const list = (prev[key] || []).filter((e) => e.type !== 'rest')
      return { ...prev, [key]: [...list, { id: uid(), type: 'workout', workoutId, status: 'planned' }] }
    })
  }, [setScheduled])

  const markRestDay = useCallback((key, stretchId = null) => {
    setScheduled((prev) => {
      const done = (prev[key] || []).filter((e) => e.status === 'done')
      return { ...prev, [key]: [...done, { id: uid(), type: 'rest', workoutId: stretchId, status: 'planned' }] }
    })
  }, [setScheduled])

  const updateScheduled = useCallback((key, entryId, patch) => {
    setScheduled((prev) => {
      if (!prev[key]) return prev
      return { ...prev, [key]: prev[key].map((e) => (e.id === entryId ? { ...e, ...patch } : e)) }
    })
  }, [setScheduled])

  const removeScheduled = useCallback((key, entryId) => {
    setScheduled((prev) => {
      const list = (prev[key] || []).filter((e) => e.id !== entryId)
      const next = { ...prev }
      if (list.length) next[key] = list
      else delete next[key]
      return next
    })
  }, [setScheduled])

  // Replace everything not yet completed in the plan's date range.
  const applyPlan = useCallback((plan) => {
    setScheduled((prev) => {
      const next = { ...prev }
      Object.entries(plan).forEach(([key, entries]) => {
        const done = (prev[key] || []).filter((e) => e.status === 'done')
        const fresh = entries.map((e) => ({ id: uid(), status: 'planned', source: 'plan', ...e }))
        next[key] = [...done, ...fresh]
      })
      return next
    })
  }, [setScheduled])

  const clearFuturePlan = useCallback(() => {
    const today = todayKey()
    setScheduled((prev) => {
      const next = {}
      Object.entries(prev).forEach(([key, list]) => {
        const keep = key < today ? list : list.filter((e) => e.status === 'done')
        if (keep.length) next[key] = keep
      })
      return next
    })
  }, [setScheduled])

  // ---------- Custom workouts ----------
  const saveCustomWorkout = useCallback((workout) => {
    setCustom((prev) => {
      const exists = prev.some((w) => w.id === workout.id)
      return exists ? prev.map((w) => (w.id === workout.id ? workout : w)) : [workout, ...prev]
    })
  }, [setCustom])

  const deleteCustomWorkout = useCallback((id) => {
    setCustom((prev) => prev.filter((w) => w.id !== id))
    tombstone([id])
    setScheduled((prev) => {
      const next = {}
      Object.entries(prev).forEach(([key, list]) => {
        const keep = list.filter((e) => e.workoutId !== id || e.status === 'done')
        if (keep.length) next[key] = keep
      })
      return next
    })
  }, [setCustom, setScheduled, tombstone])

  // ---------- Logging & streak ----------
  const effectiveStreak = useMemo(() => {
    const last = userStreak.lastWorkoutDate
    if (!last) return 0
    const today = todayKey()
    if (last === today) return userStreak.current
    // Streak survives if every day since the last workout (up to yesterday) was a planned rest day.
    let d = addDays(parseKey(last), 1)
    while (dateKey(d) < today) {
      const k = dateKey(d)
      if (!(scheduledWorkouts[k] || []).some((e) => e.type === 'rest')) return 0
      d = addDays(d, 1)
    }
    return userStreak.current
  }, [userStreak, scheduledWorkouts])

  const logWorkout = useCallback((session) => {
    const key = todayKey()
    const entry = { id: uid(), date: key, completedAt: new Date().toISOString(), ...session }
    setHistory((prev) => [entry, ...prev])
    setRecords((prev) => updateRecords(prev, session))

    // Mark today's matching scheduled item as done (or add a completed marker).
    // One-off generated workouts never touch the calendar plan.
    if (!session.quick) setScheduled((prev) => {
      const list = [...(prev[key] || [])]
      const idx = list.findIndex((e) => e.status !== 'done' && (e.id === session.scheduledEntryId || e.workoutId === session.workoutId))
      if (idx >= 0) list[idx] = { ...list[idx], status: 'done', historyId: entry.id }
      else list.push({ id: uid(), type: 'workout', workoutId: session.workoutId, status: 'done', historyId: entry.id })
      return { ...prev, [key]: list }
    })

    setStreak((prev) => {
      if (prev.lastWorkoutDate === key) return { ...prev, current: Math.max(1, prev.current) }
      const current = effectiveStreak > 0 ? effectiveStreak + 1 : 1
      return { current, best: Math.max(prev.best || 0, current), lastWorkoutDate: key }
    })
    return entry
  }, [setHistory, setScheduled, setStreak, setRecords, effectiveStreak])

  const updateHistory = useCallback((id, patch) => {
    setHistory((prev) => prev.map((h) => (h.id === id ? { ...h, ...patch } : h)))
  }, [setHistory])

  // Most recent difficulty rating for a workout, for the "last time felt..." nudge.
  const lastRating = useCallback((workoutId) => completedHistory.find((h) => h.workoutId === workoutId && h.rating) || null, [completedHistory])

  // ---------- Derived stats ----------
  const stats = useMemo(() => {
    const weekStart = dateKey(startOfWeek(new Date()))
    const thisWeek = completedHistory.filter((h) => h.date >= weekStart).length
    // Consecutive weeks (ending this week, or last week if this week is still empty) with 1+ workout.
    const weeks = new Set(completedHistory.map((h) => dateKey(startOfWeek(parseKey(h.date)))))
    let cursor = startOfWeek(new Date())
    if (!weeks.has(dateKey(cursor))) cursor = addDays(cursor, -7)
    let weekStreak = 0
    while (weeks.has(dateKey(cursor))) {
      weekStreak++
      cursor = addDays(cursor, -7)
    }
    return { thisWeek, total: completedHistory.length, weekStreak, dayStreak: effectiveStreak, bestDayStreak: userStreak.best }
  }, [completedHistory, effectiveStreak, userStreak.best])

  const value = {
    scheduledWorkouts, completedHistory, customWorkouts, userStreak,
    allWorkouts, getWorkout,
    scheduleWorkout, markRestDay, removeScheduled, updateScheduled, applyPlan, clearFuturePlan,
    saveCustomWorkout, deleteCustomWorkout, logWorkout, stats,
    personalRecords, muted, setMuted, exerciseNotes, setExerciseNote, updateHistory, lastRating,
    profile, updateProfile, exportData, importData, resetAll, snapshot, applySnapshot,
  }
  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppData() {
  const ctx = useContext(AppDataContext)
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider')
  return ctx
}
