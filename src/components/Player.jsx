import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Check, ChevronLeft, ChevronRight, Clock, Flame, Pause, Play, Plus, RotateCcw,
  SkipForward, Snowflake, Trophy, X, Flag, ListChecks, Repeat, Volume2, VolumeX, History, Medal,
  StickyNote, TrendingUp, HeartPulse, Gauge,
} from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { useCountdown, useElapsed } from '../hooks/useCountdown'
import { useRestAlert } from '../hooks/useNative'
import { stretchFor, warmupFor } from '../lib/planner'
import { estimateMinutes, formatClock, resolveItem, targetLabel } from '../lib/utils'
import { Button, CategoryBadge, IconButton, Modal, Segmented } from './ui'
import { allTimeBests, describeSet, exerciseKey, findAlternatives, lastPerformance, sessionPRs, topSet } from '../lib/pro'
import { beep, chime, unlockAudio } from '../lib/sound'
import { haptic } from '../lib/native'
import { RATINGS, nudgeFor } from '../lib/rating'
import { mainBudget, prescribe } from '../lib/prescribe'
import { clearSession, saveSession } from '../lib/session'
import { effortCue, joinWords, soreMuscles } from '../lib/science'

const SECTION_META = {
  Warmup: { label: 'Warmup', icon: Flame, cls: 'bg-orange-500/15 text-orange-300' },
  Main: { label: 'Workout', icon: Flag, cls: 'bg-emerald-500/15 text-emerald-300' },
  Cooldown: { label: 'Cooldown', icon: Snowflake, cls: 'bg-sky-500/15 text-sky-300' },
}

function buildExercises(sections) {
  const list = []
  sections.forEach(({ section, items }) => {
    items.forEach((raw, i) => {
      const r = resolveItem(raw)
      list.push({
        key: `${section}-${i}-${r.id}`,
        section,
        ...r,
        sets: Array.from({ length: r.sets }, () => ({ done: false, value: r.repsOrSeconds, weight: '' })),
      })
    })
  })
  return list
}

function sectionsFor(warm, workout, cool) {
  const sections = []
  if (warm) sections.push({ section: 'Warmup', items: warm.exercises })
  sections.push({ section: 'Main', items: workout.exercises })
  if (cool) sections.push({ section: 'Cooldown', items: cool.exercises })
  return sections
}

export function RatingNudge({ workoutId, className = '' }) {
  const { lastRating, profile } = useAppData()
  const last = lastRating(workoutId)
  if (!last) return null
  const tone = last.rating === 'brutal' ? 'bg-rose-500/10 text-rose-200 ring-rose-500/30' : last.rating === 'easy' ? 'bg-amber-400/10 text-amber-200 ring-amber-400/30' : 'bg-emerald-500/10 text-emerald-200 ring-emerald-500/30'
  return (
    <p className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm font-medium ring-1 ${tone} ${className}`}>
      <TrendingUp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{nudgeFor(last.rating, profile.unit)}
    </p>
  )
}

// ---------------------------------------------------------------- Pre-start
function StylePicker({ icon: Icon, iconCls, label, options, value, onChange, routine, locked, getWorkout }) {
  return (
    <div className="rounded-2xl bg-slate-900 p-4 ring-1 ring-white/10">
      <span className="inline-flex items-center gap-2 font-semibold"><Icon className={`h-4 w-4 ${iconCls}`} aria-hidden="true" />{label}</span>
      {!locked && <Segmented className="mt-3 w-full" options={options} value={value} onChange={onChange} />}
      <p className="mt-1.5 text-sm text-slate-400">
        {routine ? <>{locked ? 'Attached to this workout: ' : ''}<span className="text-slate-200">{routine.title}</span> · ~{estimateMinutes(routine, getWorkout)} min</> : 'Skipped'}
      </p>
    </div>
  )
}

function PreStart({ workout: original, config, onStart, onExit }) {
  const { getWorkout, profile, updateProfile, updateScheduled, scheduledWorkouts, completedHistory, lastRating } = useAppData()
  const workout = original
  const isRecovery = ['Warmup', 'Stretch'].includes(workout.category)
  const [warmStyle, setWarmStyle] = useState(config.warmup || profile.warmupStyle || 'regular')
  const [stretchStyle, setStretchStyle] = useState(config.stretch || profile.stretchStyle || 'regular')
  const customWarmup = workout.warmupId ? getWorkout(workout.warmupId) : null
  const customCooldown = workout.cooldownId ? getWorkout(workout.cooldownId) : null
  const warm = isRecovery ? null : customWarmup || getWorkout(warmupFor(warmStyle, workout))
  const cool = isRecovery ? null : customCooldown || getWorkout(stretchFor(stretchStyle, workout))
  // Planned sessions are dosed for the level and week, eased off for sore muscles, and scaled so warmup + workout + stretch fit the time.
  const extra = (warm ? estimateMinutes(warm, getWorkout) : 0) + (cool ? estimateMinutes(cool, getWorkout) : 0)
  const budget = config.minutes && !isRecovery ? mainBudget(config.minutes, extra) : null
  const plan = config.plan
  const planned = !isRecovery && !!(plan?.week || budget)
  const level = plan?.level || profile.level
  const [openedAt] = useState(() => Date.now())
  const sore = useMemo(() => (planned ? soreMuscles(completedHistory, openedAt) : {}), [planned, completedHistory, openedAt])
  const last = lastRating(original.id)
  const easeOff = last?.rating === 'brutal' && openedAt - Date.parse(last.completedAt || last.date) < 14 * 864e5
  const fitted = useMemo(
    () => (planned ? prescribe(original, { level, week: plan?.week || 1, extras: plan?.extras, mainMinutes: budget, sore, easeOff }) : original),
    [planned, original, level, plan, budget, sore, easeOff],
  )
  const main = { ...fitted, warmupId: null, cooldownId: null }
  const minutes = estimateMinutes(main, getWorkout) + extra

  const begin = () => {
    if (!isRecovery) {
      // Remember the choice for next time, and on today's planned session.
      updateProfile({ warmupStyle: warmStyle, stretchStyle })
      if (config.scheduledEntryId) {
        const key = Object.keys(scheduledWorkouts).find((k) => scheduledWorkouts[k].some((e) => e.id === config.scheduledEntryId))
        if (key) updateScheduled(key, config.scheduledEntryId, { warmup: warmStyle, stretch: stretchStyle })
      }
    }
    unlockAudio()
    onStart(buildExercises(sectionsFor(warm, fitted, cool)))
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center justify-between px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <IconButton icon={X} label="Close" onClick={onExit} />
      </div>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pb-8">
        <CategoryBadge category={workout.category} />
        <h1 className="mt-3 text-3xl font-black leading-tight">{workout.title}</h1>
        <p className="mt-2 text-slate-400">{fitted.exercises.length} exercises · about {minutes} min total{budget ? <span className="text-emerald-300"> · fitted to your {config.minutes}-min plan</span> : null}</p>
        <RatingNudge workoutId={workout.id} className="mt-4" />
        {planned && (easeOff || fitted.eased.length > 0) && (
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-400/10 px-3 py-2 text-sm font-medium text-amber-200 ring-1 ring-amber-400/30">
            <HeartPulse className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {easeOff ? 'One set fewer per exercise today, because last time was Brutal.' : `Still recovering: ${joinWords(Object.keys(sore))}. Those exercises have one set fewer today.`}
          </p>
        )}
        {planned && (
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-slate-900 px-3 py-2 text-sm text-slate-300 ring-1 ring-white/10">
            <Gauge className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
            <span>{plan?.week && <b>Week {plan.week} of 4 · {level}. </b>}{effortCue(level, fitted)}</span>
          </p>
        )}

        {!isRecovery && (
          <div className="mt-6 flex flex-col gap-2">
            <StylePicker
              icon={Flame} iconCls="text-orange-300" label="Warmup" getWorkout={getWorkout}
              options={[{ value: 'regular', label: 'Regular' }, { value: 'band', label: 'Band' }, { value: 'none', label: 'Off' }]}
              value={warmStyle} onChange={setWarmStyle} routine={warm} locked={!!customWarmup}
            />
            <StylePicker
              icon={Snowflake} iconCls="text-sky-300" label="Stretch" getWorkout={getWorkout}
              options={[{ value: 'regular', label: 'Regular' }, { value: 'yoga', label: 'Yoga' }, { value: 'none', label: 'Off' }]}
              value={stretchStyle} onChange={setStretchStyle} routine={cool} locked={!!customCooldown}
            />
          </div>
        )}

        <ol className="mt-6 flex flex-col divide-y divide-white/5 rounded-2xl bg-slate-900/60 ring-1 ring-white/10">
          {fitted.exercises.map((raw, i) => {
            const r = resolveItem(raw)
            return (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="truncate">{r.name}</span>
                <span className="shrink-0 text-slate-400">{r.sets} × {targetLabel(r)}</span>
              </li>
            )
          })}
        </ol>

        <div className="mt-auto pt-8">
          <Button size="lg" className="w-full" icon={Play} onClick={begin}>Let's go</Button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Active session
function Session({ workout, exercises, setExercises, startedAt, onFinish, onExit }) {
  const { profile, completedHistory, personalRecords, muted, setMuted, exerciseNotes, setExerciseNote } = useAppData()
  const elapsed = useElapsed(startedAt)
  const [swapOpen, setSwapOpen] = useState(false)
  const [noteEdit, setNoteEdit] = useState(null) // draft text while editing
  // Bests as they stood when the session began, so PRs compare against past workouts only.
  const [bests] = useState(() => allTimeBests(completedHistory, personalRecords))
  const prFlags = useMemo(() => sessionPRs(exercises, bests), [exercises, bests])
  const [index, setIndex] = useState(() => Math.max(0, exercises.findIndex((e) => e.sets.some((s) => !s.done))))
  const [restInfo, setRestInfo] = useState(null) // { label, nextName, autoStartTimed }
  const [confirmExit, setConfirmExit] = useState(false)
  const pendingAuto = useRef(false)

  // A new exercise starts at its name, not at the set you just ticked.
  const topRef = useRef(null)
  const shownIndex = useRef(index)
  useLayoutEffect(() => {
    if (shownIndex.current === index) return
    shownIndex.current = index
    topRef.current?.parentElement?.scrollTo(0, 0)
  }, [index])

  const totalSets = exercises.reduce((n, e) => n + e.sets.length, 0)
  const doneSets = exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)
  const current = exercises[index]
  const currentSetIdx = current.sets.findIndex((s) => !s.done)

  const timerDone = () => {
    try { navigator.vibrate?.(200) } catch { /* unsupported */ }
    haptic('done')
    if (!muted) chime()
  }
  const work = useCountdown(() => {
    timerDone()
    if (currentSetIdx >= 0) completeSet(index, currentSetIdx)
  })
  const rest = useCountdown(() => {
    timerDone()
    endRest()
  })
  useRestAlert(rest, restInfo ? `Next: ${restInfo.nextName}` : 'Time for your next set')

  // Final 3, 2, 1 second ticks on any running timer.
  const tickSecond = rest.status === 'running' ? rest.remaining : work.status === 'running' ? work.remaining : 0
  useEffect(() => {
    if (!muted && tickSecond >= 1 && tickSecond <= 3) beep()
  }, [tickSecond, muted])

  function endRest() {
    rest.stop()
    setRestInfo(null)
    if (pendingAuto.current) {
      pendingAuto.current = false
      const ex = exercisesRef.current[indexRef.current]
      const nextSet = ex?.sets.find((s) => !s.done)
      if (ex?.type === 'timed' && nextSet) work.start(Number(nextSet.value) || ex.repsOrSeconds)
    }
  }

  // Refs so timer callbacks always see the latest state.
  const exercisesRef = useRef(exercises)
  const indexRef = useRef(index)
  useLayoutEffect(() => {
    exercisesRef.current = exercises
    indexRef.current = index
  }, [exercises, index])

  function goToExercise(i) {
    work.stop()
    rest.stop()
    setRestInfo(null)
    pendingAuto.current = false
    setNoteEdit(null)
    setIndex(Math.max(0, Math.min(exercises.length - 1, i)))
  }

  function completeSet(exIdx, setIdx) {
    const list = exercisesRef.current
    const ex = list[exIdx]
    const wasDone = ex.sets[setIdx].done
    const updated = list.map((e, i) => (i !== exIdx ? e : { ...e, sets: e.sets.map((s, j) => (j === setIdx ? { ...s, done: !wasDone } : s)) }))
    setExercises(updated)
    if (wasDone) return // un-checking: no timers
    haptic('tap')

    work.stop()
    const remainingHere = updated[exIdx].sets.some((s) => !s.done)
    if (remainingHere) {
      if (exIdx !== indexRef.current) return
      if (ex.restSeconds > 0) {
        pendingAuto.current = ex.type === 'timed'
        setRestInfo({ label: 'Rest', nextName: `${ex.name} · set ${updated[exIdx].sets.findIndex((s) => !s.done) + 1}` })
        rest.start(ex.restSeconds)
      }
      return
    }
    // Exercise finished: move to the next exercise with pending sets.
    let next = updated.findIndex((e, i) => i > exIdx && e.sets.some((s) => !s.done))
    if (next < 0) next = updated.findIndex((e) => e.sets.some((s) => !s.done))
    if (next < 0) {
      rest.stop()
      setRestInfo(null)
      onFinish(updated)
      return
    }
    setIndex(next)
    const nextEx = updated[next]
    const restFor = ex.restSeconds > 0 ? ex.restSeconds : nextEx.type === 'timed' ? 5 : 0
    pendingAuto.current = nextEx.type === 'timed'
    if (restFor > 0) {
      setRestInfo({ label: ex.restSeconds > 0 ? 'Rest' : 'Get ready', nextName: nextEx.name })
      rest.start(restFor)
    } else {
      pendingAuto.current = false
    }
  }

  function updateSet(exIdx, setIdx, patch) {
    setExercises((list) => list.map((e, i) => (i !== exIdx ? e : { ...e, sets: e.sets.map((s, j) => (j === setIdx ? { ...s, ...patch } : s)) })))
  }

  function swapExercise(alt) {
    work.stop()
    rest.stop()
    setRestInfo(null)
    pendingAuto.current = false
    const cur = exercisesRef.current[index]
    const r = resolveItem({
      exerciseId: alt.id,
      sets: cur.sets.length,
      repsOrSeconds: alt.type === cur.type ? cur.repsOrSeconds : alt.defaultRepsOrSeconds,
      restSeconds: cur.restSeconds || alt.defaultRestSeconds,
    })
    const next = { key: `${cur.section}-swap-${Date.now()}-${r.id}`, section: cur.section, ...r, swappedFrom: cur.name,
      sets: Array.from({ length: r.sets }, () => ({ done: false, value: r.repsOrSeconds, weight: '' })) }
    setExercises((list) => list.map((e, i) => (i === index ? next : e)))
    setSwapOpen(false)
  }

  function addSet() {
    setExercises((list) => list.map((e, i) => (i !== index ? e : { ...e, sets: [...e.sets, { done: false, value: e.repsOrSeconds, weight: e.sets.at(-1)?.weight || '' }] })))
  }

  const section = SECTION_META[current.section]
  const SectionIcon = section.icon
  const pct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0
  const timedSet = current.type === 'timed' && currentSetIdx >= 0 ? current.sets[currentSetIdx] : null
  const timedTarget = timedSet ? Number(timedSet.value) || current.repsOrSeconds : 0
  const workShowing = work.active ? work.remaining : timedTarget
  const ringPct = work.active && work.total ? work.remaining / work.total : 1
  const last = lastPerformance(completedHistory, exerciseKey(current))
  const lastTop = last ? topSet(last.sets) : null
  const currentPRs = prFlags[index] || []
  const noteKey = exerciseKey(current)
  const note = exerciseNotes[noteKey]?.text || ''
  const saveNote = () => { setExerciseNote(noteKey, noteEdit); setNoteEdit(null) }

  return (
    <div ref={topRef} className="flex min-h-full flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b border-white/10 bg-slate-950/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="flex items-center gap-2 px-3 py-2.5">
          <IconButton icon={X} label="Exit workout" onClick={() => setConfirmExit(true)} />
          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-sm font-bold">{workout.title}</p>
            <p className="font-mono text-xs text-slate-400"><Clock className="mr-1 inline h-3 w-3 align-[-1px]" aria-hidden="true" />{formatClock(elapsed)}</p>
          </div>
          <IconButton icon={muted ? VolumeX : Volume2} label={muted ? 'Unmute timer beeps' : 'Mute timer beeps'} aria-pressed={muted} onClick={() => { setMuted(!muted); if (muted) { unlockAudio(); beep() } }} />
          <Button size="sm" variant="secondary" icon={Flag} onClick={() => { work.stop(); rest.stop(); setRestInfo(null); onFinish(exercises) }}>Finish</Button>
        </div>
        <div className="px-4 pb-3">
          <div className="flex justify-between text-[11px] font-semibold text-slate-400">
            <span>{doneSets}/{totalSets} sets</span><span>{pct}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-lg flex-1 px-4 pb-40 pt-5">
        <div className="flex items-center justify-between gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${section.cls}`}>
            <SectionIcon className="h-3.5 w-3.5" aria-hidden="true" />{section.label}
          </span>
          <span className="text-xs font-semibold text-slate-400">Exercise {index + 1} of {exercises.length}</span>
        </div>
        <div className="mt-3 flex items-start gap-2">
          <h2 className="min-w-0 flex-1 text-3xl font-black leading-tight">{current.name}</h2>
          <button type="button" onClick={() => setSwapOpen(true)} aria-label={`Swap ${current.name}`} className="mt-1 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-slate-800 px-3 text-sm font-semibold text-cyan-300 ring-1 ring-inset ring-white/10 hover:bg-slate-700">
            <Repeat className="h-4 w-4" aria-hidden="true" />Swap
          </button>
        </div>
        {current.swappedFrom && <p className="mt-1 text-xs text-slate-500">Swapped in for {current.swappedFrom}</p>}
        {noteEdit === null ? (
          note ? (
            <button type="button" onClick={() => setNoteEdit(note)} aria-label={`Edit note for ${current.name}`} className="mt-2 flex w-full items-start gap-2 rounded-xl bg-amber-400/15 px-3 py-2 text-left text-sm font-medium text-amber-200 ring-1 ring-amber-400/40">
              <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" /><span className="min-w-0 flex-1 break-words">{note}</span>
            </button>
          ) : (
            <button type="button" onClick={() => setNoteEdit('')} className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-amber-300 hover:text-amber-200">
              <StickyNote className="h-4 w-4" aria-hidden="true" />Add note
            </button>
          )
        ) : (
          <div className="mt-2 rounded-xl bg-amber-400/10 p-2 ring-1 ring-amber-400/40">
            <textarea
              autoFocus rows={2} maxLength={160} value={noteEdit} onChange={(e) => setNoteEdit(e.target.value)}
              placeholder="e.g. Seat height 4, use the 25s, grip just outside shoulders"
              aria-label={`Note for ${current.name}`}
              className="w-full resize-none rounded-lg bg-slate-950/60 px-3 py-2 text-sm text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <div className="mt-1.5 flex items-center justify-end gap-2">
              {note && <Button size="sm" variant="ghost" onClick={() => { setExerciseNote(noteKey, ''); setNoteEdit(null) }}>Delete</Button>}
              <Button size="sm" variant="secondary" onClick={() => setNoteEdit(null)}>Cancel</Button>
              <Button size="sm" variant="amber" onClick={saveNote}>Save note</Button>
            </div>
          </div>
        )}
        <p className="mt-1 text-sm text-slate-400">
          {current.muscleGroup} · Target <span className="font-semibold text-emerald-300">{current.sets.length} × {targetLabel(current)}</span>
          {current.restSeconds > 0 && <> · {current.restSeconds}s rest</>}
        </p>
        {lastTop && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-500">
            <History className="h-3.5 w-3.5" aria-hidden="true" />Last: {describeSet(last.type, lastTop, profile.unit)}
          </p>
        )}
        {current.cues.length > 0 && (
          <ul className="mt-4 flex flex-col gap-1.5 rounded-2xl bg-slate-900/70 p-4 text-sm text-slate-200 ring-1 ring-white/10">
            {current.cues.map((c) => <li key={c} className="flex gap-2"><span className="text-cyan-400">›</span>{c}</li>)}
          </ul>
        )}

        {/* Timed exercise countdown */}
        {current.type === 'timed' && currentSetIdx >= 0 && (
          <div className="mt-5 flex flex-col items-center rounded-2xl bg-slate-900/70 p-5 ring-1 ring-white/10">
            <div className="relative h-44 w-44">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="45" className="fill-none stroke-slate-800" strokeWidth="8" />
                <circle cx="50" cy="50" r="45" className="fill-none stroke-cyan-400 transition-[stroke-dashoffset] duration-200" strokeWidth="8" strokeLinecap="round" strokeDasharray={283} strokeDashoffset={283 * (1 - ringPct)} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-4xl font-black tabular-nums">{formatClock(workShowing)}</span>
                <span className="text-xs text-slate-400">Set {currentSetIdx + 1} of {current.sets.length}</span>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              {work.status === 'idle' && <Button icon={Play} onClick={() => { rest.stop(); setRestInfo(null); pendingAuto.current = false; work.start(timedTarget) }}>Start timer</Button>}
              {work.status === 'running' && <Button variant="secondary" icon={Pause} onClick={work.pause}>Pause</Button>}
              {work.status === 'paused' && <Button icon={Play} onClick={work.resume}>Resume</Button>}
              {work.active && <Button variant="ghost" icon={RotateCcw} onClick={work.stop}>Reset</Button>}
            </div>
          </div>
        )}

        {/* Set logging */}
        <div className="mt-5">
          <div className="mb-2 grid grid-cols-[2.25rem_1fr_1fr_2.75rem] gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <span>Set</span>
            <span>{current.type === 'timed' ? 'Seconds' : 'Reps'}</span>
            <span>{current.type === 'timed' ? '' : `Weight (${profile.unit})`}</span>
            <span className="text-center">Done</span>
          </div>
          <div className="flex flex-col gap-2">
            {current.sets.map((s, j) => (
              <div key={j} className={`grid grid-cols-[2.25rem_1fr_1fr_2.75rem] items-center gap-2 rounded-xl p-1.5 ring-1 ring-inset transition ${s.done ? 'bg-emerald-500/10 ring-emerald-500/30' : j === currentSetIdx ? 'bg-slate-800 ring-cyan-400/40' : 'bg-slate-900 ring-white/10'}`}>
                <span className="relative text-center text-sm font-bold text-slate-300">
                  {j + 1}
                  {currentPRs[j] && <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-1.5 py-px text-[9px] font-black tracking-wide text-slate-950">PR</span>}
                </span>
                <input
                  type="number" inputMode="numeric" min={0} aria-label={`Set ${j + 1} ${current.type === 'timed' ? 'seconds' : 'reps'}`}
                  value={s.value}
                  onChange={(e) => updateSet(index, j, { value: e.target.value === '' ? '' : Math.max(0, Number(e.target.value)) })}
                  className="h-10 w-full rounded-lg bg-slate-950/60 px-2 text-center text-sm font-semibold text-white ring-1 ring-inset ring-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                />
                {current.type === 'timed' ? <span /> : (
                  <input
                    type="number" inputMode="decimal" min={0} placeholder={last?.sets[j]?.weight ? String(last.sets[j].weight) : '—'} aria-label={`Set ${j + 1} weight`}
                    value={s.weight}
                    onChange={(e) => updateSet(index, j, { weight: e.target.value })}
                    className="h-10 w-full rounded-lg bg-slate-950/60 px-2 text-center text-sm font-semibold text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                )}
                <button
                  type="button"
                  onClick={() => completeSet(index, j)}
                  aria-label={s.done ? `Undo set ${j + 1}` : `Complete set ${j + 1}`}
                  aria-pressed={s.done}
                  className={`flex h-10 w-10 items-center justify-center justify-self-center rounded-lg transition ${s.done ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
                >
                  <Check className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          {currentPRs.some(Boolean) && (
            <p className="mt-3 flex w-fit items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-sm font-black text-amber-300 ring-1 ring-amber-400/40">
              <Medal className="h-4 w-4" aria-hidden="true" />NEW PR!
            </p>
          )}
          <button type="button" onClick={addSet} className="mt-2 inline-flex items-center gap-1 px-1 text-sm font-semibold text-cyan-300 hover:text-cyan-200">
            <Plus className="h-4 w-4" aria-hidden="true" /> Add set
          </button>
        </div>
      </div>

      {/* Bottom controls / rest timer */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-white/10 bg-slate-950/95 backdrop-blur pb-safe">
        {restInfo && (
          <div className="mx-auto max-w-lg px-4 pt-4">
            <div className="rounded-2xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/10 p-4 ring-1 ring-cyan-400/30">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-cyan-300">{restInfo.label}{rest.status === 'paused' ? ' · paused' : ''}</p>
                  <p className="font-mono text-4xl font-black tabular-nums">{formatClock(rest.remaining)}</p>
                  <p className="truncate text-xs text-slate-300">Next: {restInfo.nextName}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {rest.status === 'paused'
                    ? <IconButton icon={Play} label="Resume rest" onClick={rest.resume} className="bg-white/10" />
                    : <IconButton icon={Pause} label="Pause rest" onClick={rest.pause} className="bg-white/10" />}
                  <button type="button" onClick={() => rest.add(15)} className="h-10 rounded-xl bg-white/10 px-3 text-sm font-bold hover:bg-white/20">+15s</button>
                  <IconButton icon={SkipForward} label="Skip rest" onClick={endRest} className="bg-white/10" />
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-cyan-400 transition-all duration-200" style={{ width: `${rest.total ? (rest.remaining / rest.total) * 100 : 0}%` }} />
              </div>
            </div>
          </div>
        )}
        <div className="mx-auto flex max-w-lg items-center gap-2 px-4 py-3">
          <Button variant="secondary" icon={ChevronLeft} onClick={() => goToExercise(index - 1)} disabled={index === 0} className="flex-1">Prev</Button>
          {index < exercises.length - 1
            ? <Button variant="secondary" onClick={() => goToExercise(index + 1)} className="flex-1">Next <ChevronRight className="h-5 w-5" aria-hidden="true" /></Button>
            : <Button icon={Flag} onClick={() => { work.stop(); rest.stop(); setRestInfo(null); onFinish(exercises) }} className="flex-1">Finish</Button>}
        </div>
      </div>

      {swapOpen && <SwapModal current={current} sessionIds={exercises.map((e) => e.id)} onPick={swapExercise} onClose={() => setSwapOpen(false)} />}

      {confirmExit && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/70 p-6" role="alertdialog" aria-modal="true" aria-label="Exit workout">
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 p-5 ring-1 ring-white/10">
            <p className="text-lg font-bold">Leave this workout?</p>
            <p className="mt-1 text-sm text-slate-400">Progress from this session won't be saved. Use Finish to log what you've done.</p>
            <div className="mt-5 flex flex-col gap-2">
              <Button variant="secondary" onClick={() => setConfirmExit(false)}>Keep training</Button>
              <Button variant="ghost" icon={ListChecks} onClick={() => { setConfirmExit(false); work.stop(); rest.stop(); setRestInfo(null); onFinish(exercises) }}>Finish &amp; review</Button>
              <Button variant="danger" onClick={onExit}>Discard workout</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Swap
function SwapModal({ current, sessionIds, onPick, onClose }) {
  const alts = useMemo(() => findAlternatives(current, 3, sessionIds), [current, sessionIds])
  const started = current.sets.some((s) => s.done)
  return (
    <Modal open onClose={onClose} title={`Swap ${current.name}`} layer="z-[80]">
      <p className="text-sm text-slate-400">Same muscle group ({current.muscleGroup}). Only this exercise changes; the rest of your workout stays as it is.</p>
      {started && <p className="mt-2 text-sm text-amber-300">Sets you've ticked for this exercise will reset.</p>}
      <div className="mt-4 flex flex-col gap-2">
        {alts.length === 0 && <p className="rounded-xl bg-slate-800 p-4 text-sm text-slate-400">No close alternatives for this one.</p>}
        {alts.map((a) => (
          <button key={a.id} type="button" onClick={() => onPick(a)} className="flex items-center gap-3 rounded-2xl bg-slate-800/70 p-4 text-left ring-1 ring-white/10 transition hover:bg-slate-800 hover:ring-cyan-400/50">
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{a.name}</span>
              <span className="mt-1 flex flex-wrap gap-1.5 text-xs">
                <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 font-semibold text-cyan-300">{a.equipment === 'None' ? 'No equipment' : a.equipment}</span>
                <span className="rounded-full bg-white/5 px-2 py-0.5 text-slate-300">{a.muscleGroup}</span>
                <span className="rounded-full bg-white/5 px-2 py-0.5 text-slate-300">{a.difficulty}</span>
              </span>
            </span>
            <Repeat className="h-5 w-5 shrink-0 text-cyan-300" aria-hidden="true" />
          </button>
        ))}
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- Finish
function Finish({ workout, exercises, durationSeconds, scheduledEntryId, onSaved, onResume, onExit }) {
  const { logWorkout, updateHistory, stats, profile, completedHistory, personalRecords } = useAppData()
  const { goTo } = useUI()
  const [saved, setSaved] = useState(null) // the history entry once logged
  const [rating, setRating] = useState(null)
  const rate = (v) => {
    const next = rating === v ? null : v
    setRating(next)
    if (saved) updateHistory(saved.id, { rating: next })
  }
  const [bests] = useState(() => allTimeBests(completedHistory, personalRecords))
  const prFlags = useMemo(() => sessionPRs(exercises, bests), [exercises, bests])
  const prs = exercises.map((e, i) => ({ e, i })).filter(({ i }) => prFlags[i].some(Boolean))
  const setsDone = exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0)
  const totalSets = exercises.reduce((n, e) => n + e.sets.length, 0)
  const exDone = exercises.filter((e) => e.sets.some((s) => s.done))
  const volume = exercises.reduce((n, e) => n + e.sets.filter((s) => s.done && e.type === 'reps').reduce((v, s) => v + (Number(s.value) || 0) * (Number(s.weight) || 0), 0), 0)

  const save = () => {
    const entry = logWorkout({
      workoutId: workout.id,
      title: workout.title,
      category: workout.category,
      ...(workout.quick ? { quick: true } : {}),
      ...(rating ? { rating } : {}),
      scheduledEntryId,
      durationSeconds,
      totalSets: setsDone,
      exercises: exDone.map((e) => ({
        name: e.name,
        exerciseId: e.id,
        muscleGroup: e.muscleGroup,
        type: e.type,
        section: e.section,
        sets: e.sets.filter((s) => s.done).map((s) => ({ value: Number(s.value) || 0, weight: s.weight === '' ? null : Number(s.weight) })),
      })),
    })
    setSaved(entry)
    onSaved()
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-5 pb-8 pt-[max(2rem,env(safe-area-inset-top))]">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950">
            <Trophy className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-3xl font-black">{saved ? 'Logged. Nice work!' : 'Workout complete'}</h1>
          <p className="mt-1 text-slate-400">{workout.title}</p>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2">
          {[
            ['Time', formatClock(durationSeconds)],
            ['Sets', `${setsDone}/${totalSets}`],
            [volume > 0 ? 'Volume' : 'Exercises', volume > 0 ? `${volume.toLocaleString()} ${profile.unit}` : exDone.length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-slate-900 p-3 text-center ring-1 ring-white/10">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-black tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        {prs.length > 0 && (
          <div className="mt-4 rounded-2xl bg-amber-400/10 p-4 ring-1 ring-amber-400/40">
            <p className="inline-flex items-center gap-1.5 font-black text-amber-300"><Medal className="h-5 w-5" aria-hidden="true" />NEW PR{prs.length > 1 ? 's' : ''}!</p>
            <ul className="mt-1 flex flex-col gap-0.5 text-sm text-slate-200">
              {prs.map(({ e, i }) => {
                const best = topSet(e.sets.filter((s, j) => prFlags[i][j]))
                return <li key={e.key}>{e.name}: {describeSet(e.type, best, profile.unit)}</li>
              })}
            </ul>
          </div>
        )}

        <div className="mt-4 rounded-2xl bg-slate-900 p-4 ring-1 ring-white/10">
          <p className="text-center text-sm font-bold">How did that feel?</p>
          <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Workout difficulty">
            {RATINGS.map((r) => {
              const active = rating === r.value
              const tone = r.value === 'brutal' ? 'ring-rose-400 bg-rose-500/15 text-rose-200' : r.value === 'easy' ? 'ring-amber-400 bg-amber-400/15 text-amber-200' : 'ring-emerald-400 bg-emerald-500/15 text-emerald-200'
              return (
                <button key={r.value} type="button" role="radio" aria-checked={active} onClick={() => rate(r.value)}
                  className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2.5 text-xs font-bold ring-1 ring-inset transition ${active ? tone + ' ring-2' : 'bg-slate-800 text-slate-300 ring-white/10 hover:bg-slate-700'}`}>
                  <span className="text-xl" aria-hidden="true">{r.emoji}</span>{r.label}
                </button>
              )
            })}
          </div>
          {rating && <p className="mt-2 text-center text-xs text-slate-400">{workout.quick ? 'Saved with this log.' : 'You\'ll get a tip based on this next time.'}</p>}
        </div>

        {saved && (
          <div className="mt-4 rounded-2xl bg-emerald-500/10 p-4 text-center ring-1 ring-emerald-500/30">
            <p className="font-bold text-emerald-300">🔥 {stats.dayStreak}-day streak</p>
            <p className="text-sm text-slate-300">{workout.quick ? 'Saved to your history.' : 'Saved to your history and today\'s calendar.'}</p>
          </div>
        )}

        <div className="mt-5 flex flex-col divide-y divide-white/5 rounded-2xl bg-slate-900/60 ring-1 ring-white/10">
          {exercises.map((e) => {
            const d = e.sets.filter((s) => s.done)
            return (
              <div key={e.key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className={`truncate ${d.length ? '' : 'text-slate-500 line-through'}`}>{e.name}{prFlags[exercises.indexOf(e)]?.some(Boolean) && <span className="ml-2 rounded-full bg-amber-400 px-1.5 py-px text-[10px] font-black text-slate-950">PR</span>}</span>
                <span className="shrink-0 text-slate-400">
                  {d.length ? d.map((s) => (e.type === 'timed' ? `${s.value}s` : `${s.value}${s.weight ? `×${s.weight}` : ''}`)).join(' · ') : 'skipped'}
                </span>
              </div>
            )
          })}
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-8">
          {saved ? (
            <>
              <Button size="lg" onClick={onExit}>Done</Button>
              <Button variant="secondary" onClick={() => { onExit(); goTo('calendar') }}>View calendar</Button>
            </>
          ) : (
            <>
              <Button size="lg" icon={Check} onClick={save} disabled={setsDone === 0}>Save &amp; Log Workout</Button>
              {setsDone === 0 && <p className="text-center text-xs text-slate-400">Complete at least one set to log this workout.</p>}
              {setsDone < totalSets && <Button variant="secondary" icon={Play} onClick={onResume}>Back to workout</Button>}
              <Button variant="ghost" onClick={onExit}>Discard</Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Player root
export default function Player({ config, onExit: close }) {
  const { resume } = config
  const { getWorkout } = useAppData()
  const workout = useMemo(() => config.workout || getWorkout(config.workoutId), [getWorkout, config.workout, config.workoutId])
  // Generated workouts skip the pre-start screen and go straight into the session.
  const [stage, setStage] = useState(resume?.stage || (config.autostart && workout ? 'active' : 'prestart'))
  const [exercises, setExercises] = useState(() => {
    if (resume) return resume.exercises
    if (!config.autostart || !workout) return []
    const warm = workout.warmupId ? getWorkout(workout.warmupId) : null
    const cool = workout.cooldownId ? getWorkout(workout.cooldownId) : null
    return buildExercises(sectionsFor(warm, workout, cool))
  })
  const [startedAt, setStartedAt] = useState(() => resume?.startedAt || (config.autostart ? Date.now() : 0))
  const [duration, setDuration] = useState(resume?.duration || 0)
  const [logged, setLogged] = useState(false)

  // Keep the session on this device until it's logged or discarded, so a reload can pick it up again.
  const scheduledEntryId = config.scheduledEntryId
  useEffect(() => {
    if (logged) clearSession()
    else if (workout && stage !== 'prestart') saveSession({ stage, workout, scheduledEntryId, exercises, startedAt, duration })
  }, [logged, workout, stage, scheduledEntryId, exercises, startedAt, duration])
  const onExit = () => { clearSession(); close() }

  // Each screen starts at the top instead of wherever the last one was scrolled to.
  const scroller = useRef(null)
  useLayoutEffect(() => { scroller.current?.scrollTo(0, 0) }, [stage, logged])

  if (!workout) return null
  return (
    <div ref={scroller} className="fixed inset-0 z-[60] overflow-y-auto bg-slate-950" role="dialog" aria-modal="true" aria-label={`${workout.title} player`}>
      {stage === 'prestart' && (
        <PreStart workout={workout} config={config} onExit={onExit} onStart={(list) => { setExercises(list); setStartedAt(Date.now()); setStage('active') }} />
      )}
      {stage === 'active' && (
        <Session
          workout={workout}
          exercises={exercises}
          setExercises={setExercises}
          startedAt={startedAt}
          onExit={onExit}
          onFinish={(list) => { setExercises(list); setDuration(Math.round((Date.now() - startedAt) / 1000)); setStage('finish') }}
        />
      )}
      {stage === 'finish' && (
        <Finish
          workout={workout}
          exercises={exercises}
          durationSeconds={duration}
          scheduledEntryId={config.scheduledEntryId}
          onSaved={() => setLogged(true)}
          onResume={() => setStage('active')}
          onExit={onExit}
        />
      )}
    </div>
  )
}
