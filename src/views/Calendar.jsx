import { DURATIONS } from '../lib/quickgen'
import { useMemo, useState } from 'react'
import {
  BedDouble, CalendarPlus, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Clock, Eraser,
  Play, Trash2, WandSparkles, Eye, Check,
} from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { STRETCH_STYLES, WARMUP_STYLES, WORKOUT_TYPES, generatePlan, planSummary, typesForGoal } from '../lib/planner'
import { addDays, dateKey, formatClock, prettyDate, startOfWeek, todayKey } from '../lib/utils'
import { joinWords } from '../lib/science'
import { Button, CategoryBadge, IconButton, Modal, Segmented } from '../components/ui'
import Research from '../components/Research'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function useDayInfo() {
  const { scheduledWorkouts, completedHistory, getWorkout } = useAppData()
  const historyByDate = useMemo(() => {
    const m = {}
    completedHistory.forEach((h) => { (m[h.date] ||= []).push(h) })
    return m
  }, [completedHistory])
  return (key) => {
    const entries = scheduledWorkouts[key] || []
    const logs = historyByDate[key] || []
    const planned = entries.filter((e) => e.status !== 'done' && e.type === 'workout' && getWorkout(e.workoutId))
    const rest = entries.find((e) => e.type === 'rest' && e.status !== 'done')
    return { entries, logs, planned, rest, completed: logs.length > 0 }
  }
}

function Indicators({ info, size = 'sm' }) {
  const cls = size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2'
  return (
    <div className="flex items-center justify-center gap-1">
      {info.completed && <span className={`${cls} rounded-full bg-emerald-400`} />}
      {info.planned.length > 0 && <span className={`${cls} rounded-full bg-cyan-400`} />}
      {info.rest && <span className={`${cls} rounded-full bg-amber-400`} />}
    </div>
  )
}

// ---------------------------------------------------------------- Day detail
function DayPanel({ dayKey, onClose }) {
  const { allWorkouts, getWorkout, scheduleWorkout, markRestDay, removeScheduled, profile } = useAppData()
  const { startWorkout, openDetail } = useUI()
  const info = useDayInfo()(dayKey)
  const today = todayKey()
  const isPast = dayKey < today
  const isToday = dayKey === today
  const [pick, setPick] = useState('')
  const [openLog, setOpenLog] = useState(null)

  const groups = useMemo(() => {
    const order = [
      ['Your Custom Workouts', (w) => !w.builtIn],
      ['Calisthenics', (w) => w.builtIn && w.category === 'Calisthenics'],
      ['Weight Training', (w) => w.builtIn && w.category === 'Weights'],
      ['Military & Tactical', (w) => w.builtIn && w.category === 'Military'],
      ['Other Useful Workouts', (w) => w.builtIn && w.category === 'Other'],
      ['Warmups', (w) => w.builtIn && w.category === 'Warmup'],
      ['Stretches & Recovery', (w) => w.builtIn && w.category === 'Stretch'],
    ]
    return order.map(([label, fn]) => [label, allWorkouts.filter(fn)]).filter(([, l]) => l.length)
  }, [allWorkouts])

  const restWorkout = info.rest?.workoutId ? getWorkout(info.rest.workoutId) : null

  return (
    <Modal
      open
      onClose={onClose}
      title={<div><div className="text-xs font-semibold uppercase tracking-wide text-slate-400">{isToday ? 'Today' : isPast ? 'Past day' : 'Upcoming'}</div><div>{prettyDate(dayKey)}</div></div>}
    >
      {/* Completed logs */}
      {info.logs.length > 0 && (
        <section className="mb-5">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-300">Completed</h3>
          <div className="flex flex-col gap-2">
            {info.logs.map((log) => (
              <div key={log.id} className="rounded-xl bg-emerald-500/10 ring-1 ring-emerald-500/25">
                <button type="button" onClick={() => setOpenLog(openLog === log.id ? null : log.id)} className="flex w-full items-center gap-3 p-3 text-left" aria-expanded={openLog === log.id}>
                  <CircleCheck className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{log.title}</p>
                    <p className="text-xs text-slate-300"><Clock className="mr-1 inline h-3 w-3 align-[-1px]" aria-hidden="true" />{formatClock(log.durationSeconds || 0)} · {log.totalSets} {log.totalSets === 1 ? 'set' : 'sets'}</p>
                  </div>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition ${openLog === log.id ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                {openLog === log.id && (
                  <ul className="flex flex-col gap-1 border-t border-emerald-500/20 px-3 py-2 text-sm">
                    {(log.exercises || []).map((e, i) => (
                      <li key={i} className="flex justify-between gap-3">
                        <span className="truncate text-slate-200">{e.name}</span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {e.sets.map((s) => (e.type === 'timed' ? `${s.value}s` : `${s.value}${s.weight ? `×${s.weight}` : ''}`)).join(' · ')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Scheduled */}
      <section className="mb-5">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-cyan-300">Scheduled</h3>
        {info.planned.length === 0 && !info.rest && <p className="text-sm text-slate-400">{isPast ? 'Nothing was scheduled.' : 'Nothing scheduled yet.'}</p>}
        <div className="flex flex-col gap-2">
          {info.planned.map((e) => {
            const w = getWorkout(e.workoutId)
            return (
              <div key={e.id} className="flex items-center gap-2 rounded-xl bg-cyan-500/10 p-3 ring-1 ring-cyan-500/25">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{w.title}</p>
                  <div className="mt-1"><CategoryBadge category={w.category} /></div>
                </div>
                {isToday
                  ? <Button size="sm" variant="cyan" icon={Play} onClick={() => { onClose(); startWorkout(w.id, { scheduledEntryId: e.id, warmup: e.warmup, stretch: e.stretch, minutes: e.minutes, plan: e }) }}>Start</Button>
                  : <IconButton icon={Eye} label={`View ${w.title}`} onClick={() => { onClose(); openDetail(w.id, e) }} />}
                <IconButton icon={Trash2} label={`Remove ${w.title}`} onClick={() => removeScheduled(dayKey, e.id)} className="hover:text-rose-300" />
              </div>
            )
          })}
          {info.rest && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-500/10 p-3 ring-1 ring-amber-500/25">
              <BedDouble className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Rest / Stretch Day</p>
                {restWorkout && <p className="truncate text-xs text-slate-300">Suggested: {restWorkout.title}</p>}
              </div>
              {restWorkout && !isPast && (
                <Button size="sm" variant="amber" icon={Play} onClick={() => { onClose(); startWorkout(restWorkout.id, { scheduledEntryId: isToday ? info.rest.id : null }) }}>Stretch</Button>
              )}
              <IconButton icon={Trash2} label="Remove rest day" onClick={() => removeScheduled(dayKey, info.rest.id)} className="hover:text-rose-300" />
            </div>
          )}
        </div>
      </section>

      {/* Add */}
      {!isPast && (
        <section className="rounded-2xl bg-slate-800/50 p-4 ring-1 ring-white/10">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-300">Add to this day</h3>
          <label className="flex flex-col gap-1">
            <span className="sr-only">Choose a workout</span>
            <select
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              className="h-11 w-full rounded-xl bg-slate-900 px-3 text-sm text-white ring-1 ring-inset ring-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            >
              <option value="">Choose a workout…</option>
              {groups.map(([label, list]) => (
                <optgroup key={label} label={label}>
                  {list.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="sm" variant="cyan" icon={CalendarPlus} disabled={!pick} onClick={() => { scheduleWorkout(dayKey, pick); setPick('') }}>Schedule</Button>
            <Button size="sm" variant="secondary" icon={BedDouble} disabled={!!info.rest} onClick={() => markRestDay(dayKey, profile.stretchStyle === 'yoga' ? 'yoga-morning' : 'st-post-full')}>Rest / Stretch</Button>
          </div>
        </section>
      )}
    </Modal>
  )
}

// ---------------------------------------------------------------- Auto-plan
/** Weekly sets per muscle the plan delivers, against the level's target. */
function PlanCheck({ summary }) {
  if (!summary.growth) {
    return <p className="mt-4 rounded-2xl bg-slate-800/60 p-4 text-sm text-slate-300 ring-1 ring-white/10">This mix builds fitness and endurance. Add Weights or Calisthenics if you also want to grow muscle.</p>
  }
  return (
    <div className="mt-4 rounded-2xl bg-slate-800/60 p-4 ring-1 ring-white/10">
      <p className="text-sm font-bold">Weekly sets per muscle</p>
      <p className="mt-0.5 text-xs text-slate-400">Average over the 4 weeks, next to the target for your level.</p>
      <ul className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2.5">
        {summary.muscles.map(({ muscle, sets, target }) => (
          <li key={muscle} className="text-xs">
            <span className="flex justify-between gap-2"><span className="text-slate-300">{muscle}</span><span className="tabular-nums text-slate-400"><b className="text-slate-200">{sets}</b> / {target}</span></span>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-700">
              <span className={`block h-full rounded-full ${summary.short.includes(muscle) ? 'bg-amber-400' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, (sets / target) * 100)}%` }} />
            </span>
          </li>
        ))}
      </ul>
      {summary.short.length > 0 && (
        <p className="mt-3 text-xs text-amber-200">{joinWords(summary.short)} {summary.short.length > 1 ? 'land' : 'lands'} under target with these choices. More days, longer sessions or fewer types would raise {summary.short.length > 1 ? 'them' : 'it'}.</p>
      )}
    </div>
  )
}

function AutoPlanModal({ onClose }) {
  const { applyPlan, getWorkout, profile, updateProfile, completedHistory } = useAppData()
  const { toast } = useUI()
  const [types, setTypes] = useState(() => profile.planTypes?.length ? profile.planTypes : typesForGoal(profile.goal))
  const [days, setDays] = useState(profile.daysPerWeek)
  const [level, setLevel] = useState(profile.level)
  const [warmup, setWarmup] = useState(profile.warmupStyle || 'regular')
  const [stretch, setStretch] = useState(profile.stretchStyle || 'regular')
  const [minutes, setMinutes] = useState(profile.planMinutes || null)
  const ordered = WORKOUT_TYPES.map((t) => t.value).filter((v) => types.includes(v))
  const preview = useMemo(() => (ordered.length ? generatePlan({ types: ordered, daysPerWeek: days, level, warmup, stretch, minutes, history: completedHistory }) : {}), [ordered.join(), days, level, warmup, stretch, minutes, completedHistory]) // eslint-disable-line react-hooks/exhaustive-deps
  const summary = useMemo(() => (ordered.length ? planSummary(preview, { types: ordered, level }) : null), [preview, level]) // eslint-disable-line react-hooks/exhaustive-deps
  const firstWeek = Object.entries(preview).slice(0, 7)
  const toggle = (v) => setTypes((ts) => (ts.includes(v) ? ts.filter((x) => x !== v) : [...ts, v]))
  const styleTitle = (list, v) => list.find((o) => o.value === v)?.label

  const generate = () => {
    if (!ordered.length) return
    updateProfile({ planTypes: ordered, warmupStyle: warmup, stretchStyle: stretch, daysPerWeek: days, level, planMinutes: minutes })
    applyPlan(preview)
    toast('4-week plan added to your calendar')
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={<span className="inline-flex items-center gap-2"><WandSparkles className="h-5 w-5 text-emerald-300" aria-hidden="true" />Auto-Plan Generator</span>}
      footer={<Button className="w-full" icon={WandSparkles} onClick={generate} disabled={!ordered.length}>{ordered.length ? 'Generate 4-Week Plan' : 'Pick at least 1 workout type'}</Button>}
    >
      <p className="text-sm text-slate-400">Fills the next 28 days with workouts for your level, spaced so muscles recover, getting harder each week. Anything not yet completed in that range is replaced.</p>
      <div className="mt-5 flex flex-col gap-4">
        <div>
          <p className="mb-1.5 text-xs font-medium text-slate-400">Workout types <span className="text-slate-500">· pick 1 or more, they rotate evenly</span></p>
          <div className="grid grid-cols-2 gap-2">
            {WORKOUT_TYPES.map((t) => {
              const on = types.includes(t.value)
              return (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(t.value)}
                  className={`flex items-start gap-2 rounded-xl p-3 text-left ring-1 ring-inset transition ${on ? 'bg-emerald-500/15 ring-emerald-400/60' : 'bg-slate-800/60 ring-white/10 hover:bg-slate-800'}`}
                >
                  <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1 ring-inset ${on ? 'bg-emerald-500 text-slate-950 ring-emerald-500' : 'ring-white/20'}`}>
                    {on && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold leading-tight">{t.label}</span>
                    <span className="block text-[11px] leading-snug text-slate-400">{t.sub}</span>
                  </span>
                </button>
              )
            })}
          </div>
          {!ordered.length && <p className="mt-1.5 text-xs text-rose-300">Select at least one type to generate a plan.</p>}
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-400">Days per week</p>
          <Segmented className="w-full" options={[3, 4, 5, 6].map((n) => ({ value: n, label: `${n}` }))} value={days} onChange={setDays} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-400">Session length <span className="text-slate-500">· warmup and stretch included</span></p>
          <div className="grid grid-cols-5 gap-1.5">
            {[null, ...DURATIONS].map((m) => {
              const on = minutes === m
              return (
                <button key={m ?? 'any'} type="button" aria-pressed={on} onClick={() => setMinutes(m)}
                  className={`h-10 rounded-xl text-sm font-semibold ring-1 ring-inset transition ${on ? 'bg-emerald-500 ring-emerald-500' : 'bg-slate-800/80 text-slate-300 ring-white/10 hover:bg-slate-700'}`}>
                  {m ? `${m}m` : 'Any'}
                </button>
              )
            })}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">{minutes ? `Every workout is scaled to fit ${minutes} minutes.` : 'Any: each workout runs its normal length.'}</p>
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-400">Experience level</p>
          <Segmented className="w-full" options={['Beginner', 'Intermediate', 'Advanced']} value={level} onChange={setLevel} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-400">Warmup before every session</p>
          <Segmented className="w-full" options={[{ value: 'regular', label: 'Regular' }, { value: 'band', label: 'Band Tension' }, { value: 'none', label: 'None' }]} value={warmup} onChange={setWarmup} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-400">Stretch after every session &amp; on rest days</p>
          <Segmented className="w-full" options={[{ value: 'regular', label: 'Regular' }, { value: 'yoga', label: 'Yoga' }, { value: 'none', label: 'None' }]} value={stretch} onChange={setStretch} />
        </div>
      </div>
      <h4 className="mb-2 mt-6 text-xs font-bold uppercase tracking-wide text-slate-400">First week preview</h4>
      {ordered.length > 0 && (
        <p className="mb-2 text-xs text-slate-400">
          Each session{minutes ? ` (${minutes} min)` : ''}: {warmup === 'none' ? 'no warmup' : `${styleTitle(WARMUP_STYLES, warmup)} warmup`} → workout → {stretch === 'none' ? 'no stretch' : `${styleTitle(STRETCH_STYLES, stretch)} stretch`}
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {firstWeek.map(([key, [entry]]) => {
          const w = getWorkout(entry.workoutId)
          const rest = entry.type === 'rest'
          return (
            <li key={key} className="flex items-center gap-3 text-sm">
              <span className="w-20 shrink-0 text-slate-400">{prettyDate(key, { weekday: 'short', day: 'numeric' })}</span>
              <span className={`h-2 w-2 shrink-0 rounded-full ${rest ? 'bg-amber-400' : 'bg-cyan-400'}`} />
              <span className={`min-w-0 flex-1 truncate ${rest ? 'text-amber-200' : ''}`}>{rest ? `Rest${w ? ` · ${w.title}` : ''}` : w?.title}</span>
              {!rest && <CategoryBadge category={w?.category} />}
            </li>
          )
        })}
      </ul>
      {summary && <PlanCheck summary={summary} />}
      <Research className="mt-4" />
    </Modal>
  )
}

// ---------------------------------------------------------------- Calendar
export default function CalendarView({ params = {} }) {
  const { getWorkout, clearFuturePlan, scheduledWorkouts } = useAppData()
  const { toast } = useUI()
  const dayInfo = useDayInfo()
  const [mode, setMode] = useState('month')
  const [cursor, setCursor] = useState(() => new Date())
  const [selected, setSelected] = useState(params.date || null)
  const [showPlan, setShowPlan] = useState(!!params.autoPlan)
  const [confirmClear, setConfirmClear] = useState(false)
  const today = todayKey()

  const hasFuture = Object.entries(scheduledWorkouts).some(([k, l]) => k >= today && l.some((e) => e.status !== 'done'))

  const days = useMemo(() => {
    if (mode === 'week') {
      const s = startOfWeek(cursor)
      return Array.from({ length: 7 }, (_, i) => addDays(s, i))
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
    const s = startOfWeek(first)
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0)
    const cells = Math.ceil(((first.getDay() + 6) % 7 + last.getDate()) / 7) * 7
    return Array.from({ length: cells }, (_, i) => addDays(s, i))
  }, [mode, cursor])

  const move = (dir) => {
    setCursor((c) => (mode === 'week' ? addDays(c, dir * 7) : new Date(c.getFullYear(), c.getMonth() + dir, 1)))
  }
  const title = mode === 'month'
    ? cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : `${days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Calendar</h1>
          <p className="mt-1 text-sm text-slate-400">Tap any day to schedule, start or review a workout.</p>
        </div>
        <div className="flex gap-2">
          {hasFuture && (confirmClear ? (
            <>
              <Button size="sm" variant="danger" onClick={() => { clearFuturePlan(); setConfirmClear(false); toast('Upcoming schedule cleared') }}>Clear all upcoming?</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmClear(false)}>Cancel</Button>
            </>
          ) : (
            <Button size="sm" variant="secondary" icon={Eraser} onClick={() => setConfirmClear(true)}>Clear</Button>
          ))}
          <Button size="sm" icon={WandSparkles} onClick={() => setShowPlan(true)}>Auto-Plan</Button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label={mode === 'month' ? 'Previous month' : 'Previous week'} onClick={() => move(-1)} />
          <h2 className="min-w-0 px-1 text-lg font-bold">{title}</h2>
          <IconButton icon={ChevronRight} label={mode === 'month' ? 'Next month' : 'Next week'} onClick={() => move(1)} />
          <button type="button" onClick={() => setCursor(new Date())} className="ml-1 rounded-lg px-2 py-1 text-xs font-semibold text-cyan-300 hover:bg-white/5">Today</button>
        </div>
        <Segmented size="sm" options={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }]} value={mode} onChange={setMode} />
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-400" />Completed</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-cyan-400" />Scheduled</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />Rest / Stretch</span>
      </div>

      {mode === 'month' ? (
        <div className="mt-4 rounded-2xl bg-slate-900/70 p-2 ring-1 ring-white/10 sm:p-3">
          <div className="grid grid-cols-7 gap-1 pb-1 text-center text-[11px] font-semibold uppercase text-slate-500">
            {WEEKDAYS.map((d) => <span key={d}><span className="min-[400px]:hidden">{d[0]}</span><span className="hidden min-[400px]:inline">{d}</span></span>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const key = dateKey(d)
              const info = dayInfo(key)
              const inMonth = d.getMonth() === cursor.getMonth()
              const isToday = key === today
              const label = info.completed ? info.logs[0].title : info.planned[0] ? getWorkout(info.planned[0].workoutId)?.title : info.rest ? 'Rest' : ''
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelected(key)}
                  aria-label={`${prettyDate(key)}${label ? `, ${label}` : ''}`}
                  className={`flex aspect-square flex-col items-center rounded-xl p-1 text-sm transition sm:aspect-auto sm:min-h-24 sm:items-stretch sm:p-2 ${inMonth ? 'bg-slate-800/60 hover:bg-slate-700/70' : 'bg-transparent text-slate-600 hover:bg-slate-800/40'} ${info.completed ? 'ring-1 ring-inset ring-emerald-500/40' : ''}`}
                >
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold sm:self-start ${isToday ? 'bg-emerald-500 text-slate-950' : ''}`}>{d.getDate()}</span>
                  <div className="mt-auto sm:hidden"><Indicators info={info} /></div>
                  {label && (
                    <span className={`mt-1 hidden truncate rounded px-1.5 py-0.5 text-left text-[11px] font-semibold sm:block ${info.completed ? 'bg-emerald-500/20 text-emerald-200' : info.planned.length ? 'bg-cyan-500/15 text-cyan-200' : 'bg-amber-500/15 text-amber-200'}`}>
                      {label}
                    </span>
                  )}
                  {(info.logs.length + info.planned.length > 1) && <span className="mt-0.5 hidden text-left text-[10px] text-slate-400 sm:block">+{info.logs.length + info.planned.length - 1} more</span>}
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-2 lg:grid-cols-7">
          {days.map((d) => {
            const key = dateKey(d)
            const info = dayInfo(key)
            const isToday = key === today
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelected(key)}
                className={`flex gap-3 rounded-2xl bg-slate-900/70 p-3 text-left ring-1 ring-inset transition hover:bg-slate-800 lg:min-h-48 lg:flex-col ${isToday ? 'ring-emerald-500/60' : 'ring-white/10'}`}
              >
                <div className="w-12 shrink-0 text-center lg:w-auto lg:text-left">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">{d.toLocaleDateString(undefined, { weekday: 'short' })}</p>
                  <p className={`text-2xl font-black ${isToday ? 'text-emerald-400' : ''}`}>{d.getDate()}</p>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  {info.logs.map((l) => <span key={l.id} className="truncate rounded-lg bg-emerald-500/15 px-2 py-1 text-xs font-semibold text-emerald-200">✓ {l.title}</span>)}
                  {info.planned.map((e) => <span key={e.id} className="truncate rounded-lg bg-cyan-500/15 px-2 py-1 text-xs font-semibold text-cyan-200">{getWorkout(e.workoutId)?.title}</span>)}
                  {info.rest && <span className="truncate rounded-lg bg-amber-500/15 px-2 py-1 text-xs font-semibold text-amber-200">Rest / Stretch</span>}
                  {!info.logs.length && !info.planned.length && !info.rest && <span className="py-1 text-xs text-slate-500">Free day</span>}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {selected && <DayPanel key={selected} dayKey={selected} onClose={() => setSelected(null)} />}
      {showPlan && <AutoPlanModal onClose={() => setShowPlan(false)} />}
    </div>
  )
}

