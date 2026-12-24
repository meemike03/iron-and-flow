import { useState } from 'react'
import {
  BedDouble, Timer, Hourglass, CalendarDays, CalendarPlus, ChevronRight, CircleCheck, Clock, Dices, Flame, History,
  Play, Snowflake, Trophy, WandSparkles, Zap, ListChecks,
} from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { FULL_STRETCH_ID, QUICK_WARMUP_ID } from '../data/workouts'
import { addDays, dateKey, estimateMinutes, formatClock, prettyDate, todayKey } from '../lib/utils'
import { Button, CategoryBadge, Card, SectionTitle, Segmented } from '../components/ui'
import RecoveryMap from '../components/RecoveryMap'
import QuickGen from '../components/QuickGen'
import { plannedWorkout } from '../lib/planner'
import { RatingNudge } from '../components/Player'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function Hero() {
  const { scheduledWorkouts, completedHistory, getWorkout, profile, updateScheduled } = useAppData()
  const { startWorkout, goTo, openDetail } = useUI()
  const key = todayKey()
  const entries = scheduledWorkouts[key] || []
  const planned = entries.filter((e) => e.type === 'workout' && e.status !== 'done' && getWorkout(e.workoutId))
  const rest = entries.find((e) => e.type === 'rest' && e.status !== 'done')
  const doneToday = completedHistory.filter((h) => h.date === key)

  const shell = 'relative overflow-hidden rounded-3xl p-5 ring-1 sm:p-7'

  if (planned.length) {
    const entry = planned[0]
    const base = getWorkout(entry.workoutId)
    const w = plannedWorkout(entry, base, getWorkout)
    const warmup = entry.warmup || profile.warmupStyle || 'regular'
    const stretch = entry.stretch || profile.stretchStyle || 'regular'
    const recovery = ['Warmup', 'Stretch'].includes(w.category)
    return (
      <div className={`${shell} bg-gradient-to-br from-emerald-500/25 via-slate-900 to-cyan-500/15 ring-emerald-500/30`}>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">Today's workout</p>
        <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">{w.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-300">
          <CategoryBadge category={w.category} />
          <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />{entry.minutes && !recovery ? `${entry.minutes} min` : `~${estimateMinutes(w, getWorkout)} min`}</span>
          <span className="inline-flex items-center gap-1"><ListChecks className="h-4 w-4" aria-hidden="true" />{w.exercises.length} exercises</span>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button size="lg" icon={Play} onClick={() => startWorkout(w.id, { scheduledEntryId: entry.id, warmup, stretch, minutes: entry.minutes, plan: entry })}>Start Workout</Button>
          <Button size="lg" variant="ghost" onClick={() => openDetail(w.id, entry)}>Details</Button>
        </div>
        {!recovery && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 sm:gap-4">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-orange-300" aria-hidden="true" /><span className="w-12 text-xs font-semibold text-slate-300">Warmup</span>
              <Segmented size="sm" className="flex-1" options={[{ value: 'regular', label: 'Regular' }, { value: 'band', label: 'Band' }, { value: 'none', label: 'Off' }]} value={warmup} onChange={(v) => updateScheduled(key, entry.id, { warmup: v })} />
            </div>
            <div className="flex items-center gap-2">
              <Snowflake className="h-4 w-4 text-sky-300" aria-hidden="true" /><span className="w-12 text-xs font-semibold text-slate-300">Stretch</span>
              <Segmented size="sm" className="flex-1" options={[{ value: 'regular', label: 'Regular' }, { value: 'yoga', label: 'Yoga' }, { value: 'none', label: 'Off' }]} value={stretch} onChange={(v) => updateScheduled(key, entry.id, { stretch: v })} />
            </div>
          </div>
        )}
        <RatingNudge workoutId={w.id} className="mt-4" />
        {planned.length > 1 && <p className="mt-3 text-xs text-slate-400">+{planned.length - 1} more scheduled today. See the calendar.</p>}
      </div>
    )
  }

  if (rest) {
    const w = (rest.workoutId && getWorkout(rest.workoutId)) || getWorkout(profile.stretchStyle === 'yoga' ? 'yoga-morning' : FULL_STRETCH_ID)
    return (
      <div className={`${shell} bg-gradient-to-br from-amber-500/20 via-slate-900 to-slate-900 ring-amber-500/30`}>
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-amber-300"><BedDouble className="h-4 w-4" aria-hidden="true" />Rest &amp; recovery day</p>
        <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">Recover today, come back stronger.</h2>
        <p className="mt-2 text-sm text-slate-300">Suggested: {w.title} (~{estimateMinutes(w, getWorkout)} min)</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button size="lg" variant="amber" icon={Play} onClick={() => startWorkout(w.id, { scheduledEntryId: rest.id })}>Start Stretch</Button>
          <Button size="lg" variant="ghost" onClick={() => goTo('workouts')}>Train anyway</Button>
        </div>
      </div>
    )
  }

  if (doneToday.length) {
    return (
      <div className={`${shell} bg-gradient-to-br from-emerald-500/20 via-slate-900 to-slate-900 ring-emerald-500/30`}>
        <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-emerald-300"><CircleCheck className="h-4 w-4" aria-hidden="true" />Done for today</p>
        <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">{doneToday[0].title} is in the books.</h2>
        <p className="mt-2 text-sm text-slate-300">{formatClock(doneToday[0].durationSeconds || 0)} · {doneToday[0].totalSets} {doneToday[0].totalSets === 1 ? 'set' : 'sets'} logged</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button size="lg" variant="secondary" icon={Snowflake} onClick={() => startWorkout(FULL_STRETCH_ID)}>Cool down stretch</Button>
          <Button size="lg" variant="ghost" icon={CalendarPlus} onClick={() => goTo('calendar')}>Plan tomorrow</Button>
        </div>
      </div>
    )
  }

  return (
    <div className={`${shell} bg-gradient-to-br from-cyan-500/20 via-slate-900 to-slate-900 ring-cyan-500/30`}>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">Nothing scheduled today</p>
      <h2 className="mt-2 text-2xl font-black leading-tight sm:text-3xl">Pick a workout or let us plan your month.</h2>
      <p className="mt-2 text-sm text-slate-300">Generate a 4-week plan in one click, or choose any routine from the library.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button size="lg" icon={WandSparkles} onClick={() => goTo('calendar', { autoPlan: true })}>Generate a plan</Button>
        <Button size="lg" variant="secondary" icon={ListChecks} onClick={() => goTo('workouts')}>Browse workouts</Button>
      </div>
    </div>
  )
}

export default function Dashboard() {
  const { stats, allWorkouts, getWorkout, scheduledWorkouts, completedHistory, profile } = useAppData()
  const { startWorkout, goTo, openDetail, toast } = useUI()
  const [quickOpen, setQuickOpen] = useState(false)

  const randomChallenge = () => {
    const pool = allWorkouts.filter((w) => w.builtIn && !['Warmup', 'Stretch'].includes(w.category) && estimateMinutes(w, getWorkout) <= 40)
    const w = pool[Math.floor(Math.random() * pool.length)]
    toast(`Today's challenge: ${w.title}`)
    startWorkout(w.id)
  }

  const upcoming = Array.from({ length: 7 }, (_, i) => dateKey(addDays(new Date(), i + 1)))
    .map((k) => ({ key: k, entries: (scheduledWorkouts[k] || []).filter((e) => e.status !== 'done') }))
    .filter((d) => d.entries.length)
    .slice(0, 5)

  const statCards = [
    { label: 'Weekly streak', value: stats.weekStreak, unit: stats.weekStreak === 1 ? 'week' : 'weeks', sub: `${stats.dayStreak}-day streak · best ${stats.bestDayStreak}`, icon: Flame, color: 'text-amber-300 bg-amber-500/15' },
    { label: 'This week', value: stats.thisWeek, unit: stats.thisWeek === 1 ? 'workout' : 'workouts', sub: 'Since Monday', icon: Trophy, color: 'text-emerald-300 bg-emerald-500/15' },
    { label: 'Total sessions', value: stats.total, unit: 'logged', sub: 'All time', icon: History, color: 'text-cyan-300 bg-cyan-500/15' },
  ]

  const quick = [
    { label: 'Quick 10-Min Warmup', sub: 'Prime every joint', icon: Zap, cls: 'from-orange-500/25 ring-orange-500/30 text-orange-300', onClick: () => startWorkout(QUICK_WARMUP_ID) },
    { label: 'Full Body Stretch', sub: 'Recover head to toe', icon: Snowflake, cls: 'from-sky-500/25 ring-sky-500/30 text-sky-300', onClick: () => startWorkout(FULL_STRETCH_ID) },
    { label: 'Random Daily Challenge', sub: 'Roll the dice', icon: Dices, cls: 'from-violet-500/25 ring-violet-500/30 text-violet-300', onClick: randomChallenge },
    { label: 'Circuit Timer', sub: 'EMOM, AMRAP, Tabata, Stopwatch', icon: Timer, cls: 'from-rose-500/25 ring-rose-500/30 text-rose-300', onClick: () => goTo('timer') },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-slate-400">{prettyDate(todayKey())}</p>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{greeting()}{profile.name.trim() ? `, ${profile.name.trim().split(/\s+/)[0]}` : ''} 💪</h1>
      </div>

      <Hero />

      <button
        type="button" onClick={() => setQuickOpen(true)}
        className="group flex items-center gap-4 rounded-3xl bg-gradient-to-r from-emerald-500/20 via-slate-900 to-cyan-500/15 p-4 text-left ring-1 ring-emerald-500/30 transition hover:brightness-125 sm:p-5"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500"><Hourglass className="h-6 w-6" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-black leading-tight">Quick Generator</span>
          <span className="block text-sm text-slate-400">Only got 10 to 90 minutes? Get a custom workout that fits.</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:text-white" aria-hidden="true" />
      </button>
      {quickOpen && <QuickGen onClose={() => setQuickOpen(false)} />}

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {statCards.map(({ label, value, unit, sub, icon: Icon, color }) => (
          <Card key={label} className="p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <span className={`hidden h-8 w-8 items-center justify-center rounded-lg sm:flex ${color}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
              <p className="text-[11px] font-semibold uppercase leading-tight tracking-wide text-slate-400">{label}</p>
            </div>
            <p className="mt-2 text-2xl font-black tabular-nums sm:text-3xl">{value}<span className="ml-1 text-xs font-semibold text-slate-400 sm:text-sm">{unit}</span></p>
            <p className="mt-0.5 hidden text-xs text-slate-500 sm:block">{sub}</p>
          </Card>
        ))}
      </div>

      <RecoveryMap />

      <section>
        <SectionTitle>Quick access</SectionTitle>
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
          {quick.map(({ label, sub, icon: Icon, cls, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              className={`group flex items-center gap-3 rounded-2xl bg-gradient-to-br to-slate-900 p-4 text-left ring-1 transition hover:brightness-125 ${cls}`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-950/40"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-white">{label}</span>
                <span className="block text-xs text-slate-400">{sub}</span>
              </span>
              <Play className="h-4 w-4 text-white/60 transition group-hover:text-white" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <SectionTitle right={<button type="button" onClick={() => goTo('calendar')} className="inline-flex items-center text-sm font-semibold text-cyan-300 hover:text-cyan-200">Calendar<ChevronRight className="h-4 w-4" aria-hidden="true" /></button>}>Coming up</SectionTitle>
          {upcoming.length ? (
            <Card className="divide-y divide-white/5">
              {upcoming.map(({ key, entries }) => {
                const e = entries[0]
                const w = e.workoutId ? getWorkout(e.workoutId) : null
                const isRest = e.type === 'rest'
                return (
                  <button key={key} type="button" onClick={() => (w && !isRest ? openDetail(w.id) : goTo('calendar', { date: key }))} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-white/5">
                    <span className="w-14 shrink-0 text-xs font-semibold text-slate-400">{prettyDate(key, { weekday: 'short', day: 'numeric' })}</span>
                    <span className={`h-2 w-2 shrink-0 rounded-full ${isRest ? 'bg-amber-400' : 'bg-cyan-400'}`} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{isRest ? 'Rest / Stretch Day' : w?.title}</span>
                    {entries.length > 1 && <span className="text-xs text-slate-500">+{entries.length - 1}</span>}
                  </button>
                )
              })}
            </Card>
          ) : (
            <Card className="flex flex-col items-start gap-3 p-4">
              <p className="text-sm text-slate-400">Nothing on the calendar this week.</p>
              <Button size="sm" variant="secondary" icon={CalendarDays} onClick={() => goTo('calendar', { autoPlan: true })}>Build a 4-week plan</Button>
            </Card>
          )}
        </section>

        <section>
          <SectionTitle>Recent activity</SectionTitle>
          {completedHistory.length ? (
            <Card className="divide-y divide-white/5">
              {completedHistory.slice(0, 5).map((h) => (
                <button key={h.id} type="button" onClick={() => goTo('calendar', { date: h.date })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-white/5">
                  <CircleCheck className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{h.title}</span>
                    <span className="block text-xs text-slate-400">{prettyDate(h.date, { weekday: 'short', month: 'short', day: 'numeric' })} · {formatClock(h.durationSeconds || 0)} · {h.totalSets} {h.totalSets === 1 ? 'set' : 'sets'}</span>
                  </span>
                </button>
              ))}
            </Card>
          ) : (
            <Card className="p-4 text-sm text-slate-400">Your finished workouts will show up here. Start one above to get going.</Card>
          )}
        </section>
      </div>
    </div>
  )
}
