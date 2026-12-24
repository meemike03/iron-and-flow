import { useMemo, useState } from 'react'
import { Check, Clock, Flame, HeartPulse, Play, Shuffle, Snowflake } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { useLocalStorage, isPlainObject } from '../hooks/useLocalStorage'
import { DURATIONS, EQUIPMENT_OPTIONS, FOCUS_OPTIONS, generateQuick } from '../lib/quickgen'
import { estimateMinutes, resolveItem, targetLabel } from '../lib/utils'
import { unlockAudio } from '../lib/sound'
import { effortCue } from '../lib/science'
import Research from './Research'
import { Button, Modal, Segmented } from './ui'

const DEFAULTS = { minutes: 30, equipment: ['None'], focus: 'Full Body', warmup: 'regular', stretch: 'regular' }

function Label({ children }) {
  return <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">{children}</p>
}

function Pill({ active, onClick, children, check = false }) {
  return (
    <button
      type="button" onClick={onClick} aria-pressed={active}
      className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold ring-1 ring-inset transition ${active ? 'bg-emerald-500 ring-emerald-500' : 'bg-slate-800 text-slate-300 ring-white/10 hover:bg-slate-700'}`}
    >
      {check && active && <Check className="h-4 w-4" aria-hidden="true" />}
      {children}
    </button>
  )
}

export default function QuickGen({ onClose }) {
  const { getWorkout, profile, completedHistory } = useAppData()
  const { startWorkout } = useUI()
  const [stored, setStored] = useLocalStorage('quickGen', DEFAULTS, isPlainObject)
  const opts = { ...DEFAULTS, ...stored }
  const set = (patch) => setStored({ ...opts, ...patch })
  const [seed, setSeed] = useState(0)

  const workout = useMemo(
    () => generateQuick({ ...opts, level: profile.level, history: completedHistory, lookup: getWorkout }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [opts.minutes, opts.focus, opts.warmup, opts.stretch, opts.equipment.join(','), profile.level, completedHistory, getWorkout, seed],
  )
  const total = estimateMinutes(workout, getWorkout)
  const heavyExtras = (opts.warmup !== 'none' || opts.stretch !== 'none') && workout.extraMinutes >= opts.minutes * 0.4

  const toggleEquip = (v) => {
    const has = opts.equipment.includes(v)
    const next = has ? opts.equipment.filter((x) => x !== v) : [...opts.equipment, v]
    set({ equipment: next.length ? next : ['None'] })
  }

  const start = () => {
    unlockAudio()
    onClose()
    startWorkout(null, { workout, autostart: true })
  }

  return (
    <Modal
      open onClose={onClose} title="Quick Generator"
      footer={(
        <div className="flex gap-2">
          <Button variant="secondary" icon={Shuffle} onClick={() => setSeed((n) => n + 1)} className="flex-1">Shuffle</Button>
          <Button icon={Play} onClick={start} className="flex-[2]">Start Now</Button>
        </div>
      )}
    >
      <p className="text-sm text-slate-400">Tell it how long you've got. It builds a one-off session that fits, and your calendar plan stays as it is.</p>

      <div className="mt-5">
        <Label>Time</Label>
        <div className="grid grid-cols-4 gap-2">
          {DURATIONS.map((m) => <Pill key={m} active={opts.minutes === m} onClick={() => set({ minutes: m })}>{m} min</Pill>)}
        </div>
      </div>

      <div className="mt-5">
        <Label>Equipment you have</Label>
        <div className="flex flex-wrap gap-2">
          {EQUIPMENT_OPTIONS.map((e) => <Pill key={e.value} check active={opts.equipment.includes(e.value)} onClick={() => toggleEquip(e.value)}>{e.label}</Pill>)}
        </div>
      </div>

      <div className="mt-5">
        <Label>Focus</Label>
        <div className="flex flex-wrap gap-2">
          {FOCUS_OPTIONS.map((f) => <Pill key={f} active={opts.focus === f} onClick={() => set({ focus: f })}>{f}</Pill>)}
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-400"><Flame className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />Warmup</p>
          <Segmented className="w-full" options={[{ value: 'regular', label: 'Regular' }, { value: 'band', label: 'Band' }, { value: 'none', label: 'Off' }]} value={opts.warmup} onChange={(v) => set({ warmup: v })} />
        </div>
        <div>
          <p className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-400"><Snowflake className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />Stretch</p>
          <Segmented className="w-full" options={[{ value: 'regular', label: 'Regular' }, { value: 'yoga', label: 'Yoga' }, { value: 'none', label: 'Off' }]} value={opts.stretch} onChange={(v) => set({ stretch: v })} />
        </div>
      </div>

      <div className="mt-5 rounded-2xl bg-slate-800/60 p-4 ring-1 ring-white/10">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-bold">{workout.title}</p>
            <p className="mt-0.5 text-xs text-slate-400">{profile.level} · {workout.exercises.length} exercises{workout.extraMinutes ? ` · includes ~${workout.extraMinutes} min warmup/stretch` : ''}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-sm font-bold text-emerald-300"><Clock className="h-4 w-4" aria-hidden="true" />~{total} min</span>
        </div>
        {workout.recoveryNote && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-400/10 px-3 py-2 text-sm text-amber-200 ring-1 ring-inset ring-amber-400/30">
            <HeartPulse className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{workout.recoveryNote}
          </p>
        )}
        <ol className="mt-3 flex flex-col divide-y divide-white/5">
          {workout.exercises.map((raw, i) => {
            const r = resolveItem(raw)
            return (
              <li key={`${r.id}-${i}`} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="truncate">{r.name}</span>
                <span className="shrink-0 text-slate-400">{r.sets} × {targetLabel(r)} · {r.restSeconds}s</span>
              </li>
            )
          })}
        </ol>
        <p className="mt-2 text-xs text-slate-400">{effortCue(profile.level, workout)}</p>
        {heavyExtras && <p className="mt-2 text-xs text-amber-300">Warmup and stretch take a good chunk of {opts.minutes} min. Turn them off for {opts.minutes} full minutes of work.</p>}
      </div>
      <Research className="mt-4" />
    </Modal>
  )
}
