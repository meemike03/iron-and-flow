import { useCallback, useEffect, useRef, useState } from 'react'
import { Flag, Minus, Pause, Play, Plus, RotateCcw, Timer as TimerIcon, Volume2, VolumeX } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useLocalStorage, isPlainObject } from '../hooks/useLocalStorage'
import { beep, chime, unlockAudio } from '../lib/sound'
import { haptic } from '../lib/native'
import { Button, Card, IconButton, Segmented } from '../components/ui'

const MODES = [
  { value: 'emom', label: 'EMOM' },
  { value: 'amrap', label: 'AMRAP' },
  { value: 'tabata', label: 'Tabata' },
  { value: 'stopwatch', label: 'Stopwatch' },
]
const MODE_INFO = {
  emom: 'Every minute on the minute: do the work at the top of each interval, rest for whatever is left.',
  amrap: 'As many rounds as possible before the clock runs out. Tap +1 each time you finish a round.',
  tabata: 'Work and rest intervals. Classic Tabata is 20s on, 10s off, 8 rounds.',
  stopwatch: 'Counts up. Tap Lap to record splits.',
}
const DEFAULTS = {
  mode: 'emom',
  emom: { minutes: 10, interval: 60 },
  amrap: { minutes: 12 },
  tabata: { work: 20, rest: 10, rounds: 8 },
}
const LEAD_IN = 5 // seconds of "get ready" before timed modes

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(n) || lo)))

function fmt(totalSeconds, showTenths = false) {
  const s = Math.max(0, totalSeconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = Math.floor(s % 60)
  const base = h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  return showTenths ? `${base}.${Math.floor((s * 10) % 10)}` : base
}

/** Where a timed mode is, given seconds elapsed since Start (lead-in included). Pure, so it never drifts. */
export function phaseAt(mode, cfg, elapsed) {
  const t = elapsed - LEAD_IN
  if (mode === 'stopwatch') return { phase: 'work', remaining: 0, round: 0, rounds: 0, progress: 0, done: false }
  if (t < 0) return { phase: 'ready', remaining: -t, round: 0, rounds: 0, progress: 1 - (-t / LEAD_IN), done: false }
  if (mode === 'emom') {
    const total = cfg.minutes * 60
    const rounds = Math.ceil(total / cfg.interval)
    if (t >= total) return { phase: 'done', remaining: 0, round: rounds, rounds, progress: 1, done: true }
    const round = Math.floor(t / cfg.interval) + 1
    const len = Math.min(cfg.interval, total - (round - 1) * cfg.interval)
    const into = t - (round - 1) * cfg.interval
    return { phase: 'work', remaining: len - into, round, rounds, progress: into / len, done: false, totalLeft: total - t }
  }
  if (mode === 'amrap') {
    const total = cfg.minutes * 60
    if (t >= total) return { phase: 'done', remaining: 0, round: 0, rounds: 0, progress: 1, done: true }
    return { phase: 'work', remaining: total - t, round: 0, rounds: 0, progress: t / total, done: false }
  }
  // tabata / custom intervals (no rest after the final round)
  const cycle = cfg.work + cfg.rest
  const total = cfg.rounds * cycle - cfg.rest
  if (t >= total) return { phase: 'done', remaining: 0, round: cfg.rounds, rounds: cfg.rounds, progress: 1, done: true }
  const round = Math.floor(t / cycle) + 1
  const into = t - (round - 1) * cycle
  if (into < cfg.work) return { phase: 'work', remaining: cfg.work - into, round, rounds: cfg.rounds, progress: into / cfg.work, done: false, totalLeft: total - t }
  return { phase: 'rest', remaining: cycle - into, round, rounds: cfg.rounds, progress: (into - cfg.work) / cfg.rest, done: false, totalLeft: total - t }
}

// Fixed workout colors (not the theme accent) so WORK vs REST is always obvious.
const PHASE_STYLE = {
  ready: { label: 'Get ready', panel: 'bg-amber-400/15 ring-amber-400/50', text: 'text-amber-300', ring: 'stroke-amber-400' },
  work: { label: 'Work', panel: 'bg-rose-500/15 ring-rose-500/50', text: 'text-rose-300', ring: 'stroke-rose-500' },
  rest: { label: 'Rest', panel: 'bg-sky-500/15 ring-sky-500/50', text: 'text-sky-300', ring: 'stroke-sky-400' },
  done: { label: 'Done', panel: 'bg-emerald-500/15 ring-emerald-500/50', text: 'text-emerald-300', ring: 'stroke-emerald-400' },
  idle: { label: 'Ready', panel: 'bg-slate-900 ring-white/10', text: 'text-slate-400', ring: 'stroke-slate-600' },
}

function Stepper({ label, value, onChange, min, max, step = 1, suffix, disabled }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-slate-400">{label}</span>
      <div className="flex h-11 items-center rounded-xl bg-slate-800 ring-1 ring-inset ring-white/10">
        <button type="button" disabled={disabled || value <= min} onClick={() => onChange(clamp(value - step, min, max))} aria-label={`Less ${label}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-l-xl text-slate-300 hover:bg-white/10 disabled:opacity-30">
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="flex-1 text-center text-base font-bold tabular-nums">{value}<span className="ml-0.5 text-xs font-semibold text-slate-400">{suffix}</span></span>
        <button type="button" disabled={disabled || value >= max} onClick={() => onChange(clamp(value + step, min, max))} aria-label={`More ${label}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-r-xl text-slate-300 hover:bg-white/10 disabled:opacity-30">
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

/** Start/pause clock based on Date.now() deltas. */
function useClock() {
  const [status, setStatus] = useState('idle') // idle | running | paused | done
  const acc = useRef(0)
  const startedAt = useRef(0)
  const [, force] = useState(0)

  useEffect(() => {
    if (status !== 'running') return
    const id = setInterval(() => force((n) => n + 1), 100)
    return () => clearInterval(id)
  }, [status])

  const elapsedMs = () => acc.current + (status === 'running' ? Date.now() - startedAt.current : 0)
  const start = () => { startedAt.current = Date.now(); setStatus('running') }
  const pause = () => { acc.current += Date.now() - startedAt.current; setStatus('paused') }
  const reset = () => { acc.current = 0; startedAt.current = 0; setStatus('idle') }
  const finish = () => { acc.current += Date.now() - startedAt.current; setStatus('done') }
  return { status, elapsedMs, start, pause, reset, finish }
}

function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return
    let lock = null
    let cancelled = false
    const get = () => navigator.wakeLock.request('screen').then((l) => { if (cancelled) l.release(); else lock = l }).catch(() => {})
    get()
    const onVis = () => { if (document.visibilityState === 'visible') get() }
    document.addEventListener('visibilitychange', onVis)
    return () => { cancelled = true; document.removeEventListener('visibilitychange', onVis); lock?.release().catch(() => {}) }
  }, [active])
}

export default function TimerView() {
  const { muted, setMuted } = useAppData()
  const [stored, setStored] = useLocalStorage('timerSettings', DEFAULTS, isPlainObject)
  const settings = { ...DEFAULTS, ...stored }
  const mode = settings.mode
  const cfg = { ...DEFAULTS[mode], ...settings[mode] }
  const setCfg = (patch) => setStored({ ...settings, [mode]: { ...cfg, ...patch } })
  const clock = useClock()
  const [amrapRounds, setAmrapRounds] = useState(0)
  const [laps, setLaps] = useState([])
  const mutedRef = useRef(muted)
  useEffect(() => { mutedRef.current = muted }, [muted])

  const elapsed = clock.elapsedMs() / 1000
  const running = clock.status === 'running'
  const p = clock.status === 'idle' ? null : phaseAt(mode, cfg, elapsed)
  const editable = clock.status === 'idle' || clock.status === 'done'
  useWakeLock(running)

  // Sounds: 3-2-1 beeps before each phase change, a chime on every change, and stop at the end.
  const lastSec = useRef(null)
  const lastPhase = useRef(null)
  const phaseKey = p ? `${p.phase}-${p.round}` : null
  const secLeft = p ? Math.ceil(p.remaining) : 0
  const { finish } = clock
  useEffect(() => {
    if (!running || mode === 'stopwatch' || !p) return
    if (phaseKey !== lastPhase.current) {
      if (lastPhase.current !== null && !mutedRef.current) chime()
      if (lastPhase.current !== null) haptic('done')
      lastPhase.current = phaseKey
    }
    if (secLeft !== lastSec.current) {
      lastSec.current = secLeft
      if (!p.done && secLeft >= 1 && secLeft <= 3 && !mutedRef.current) beep()
    }
    if (p.done) {
      try { navigator.vibrate?.([200, 100, 200]) } catch { /* unsupported */ }
      finish()
    }
  })

  const resetAll = useCallback(() => {
    clock.reset()
    lastSec.current = null
    lastPhase.current = null
    setAmrapRounds(0)
    setLaps([])
  }, [clock])

  const startOrResume = () => {
    unlockAudio()
    if (clock.status === 'done') resetAll()
    clock.start()
  }

  const switchMode = (m) => { resetAll(); setStored({ ...settings, mode: m }) }

  const lap = () => {
    const now = clock.elapsedMs()
    setLaps((prev) => [{ at: now, split: now - (prev[0]?.at || 0) }, ...prev])
  }

  const style = PHASE_STYLE[!p ? 'idle' : p.phase]
  const bigTime = mode === 'stopwatch'
    ? fmt(elapsed, true)
    : p ? fmt(Math.ceil(p.remaining)) : mode === 'emom' ? fmt(cfg.interval) : mode === 'amrap' ? fmt(cfg.minutes * 60) : fmt(cfg.work)
  const ringPct = mode === 'stopwatch' ? (elapsed % 60) / 60 : p ? 1 - p.progress : 1

  let sub = ''
  if (mode === 'emom') sub = p && p.round ? `Round ${p.round} of ${p.rounds} · ${fmt(Math.ceil(p.totalLeft || 0))} left` : `${Math.ceil((cfg.minutes * 60) / cfg.interval)} rounds of ${cfg.interval}s`
  if (mode === 'tabata') sub = p && p.round ? `Round ${p.round} of ${p.rounds}` : `${cfg.rounds} rounds · ${cfg.work}s on / ${cfg.rest}s off`
  if (mode === 'amrap') sub = `${amrapRounds} ${amrapRounds === 1 ? 'round' : 'rounds'} completed`
  if (mode === 'stopwatch') sub = laps.length ? `${laps.length} ${laps.length === 1 ? 'lap' : 'laps'}` : 'Tap Lap for splits'

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Circuit Timer</h1>
          <p className="mt-1 text-sm text-slate-400">{MODE_INFO[mode]}</p>
        </div>
        <IconButton icon={muted ? VolumeX : Volume2} label={muted ? 'Unmute timer sounds' : 'Mute timer sounds'} aria-pressed={muted} onClick={() => { setMuted(!muted); if (muted) { unlockAudio(); beep() } }} className="bg-slate-800 ring-1 ring-white/10" />
      </div>

      <Segmented className="w-full" options={MODES} value={mode} onChange={switchMode} />

      {/* Display */}
      <div className={`flex flex-col items-center rounded-3xl p-6 ring-2 transition-colors ${style.panel}`} aria-live="polite">
        <p className={`text-sm font-black uppercase tracking-[0.2em] ${style.text}`}>
          {mode === 'stopwatch' ? (running ? 'Running' : clock.status === 'paused' ? 'Paused' : 'Stopwatch') : clock.status === 'paused' ? 'Paused' : style.label}
        </p>
        <div className="relative mt-3 aspect-square w-full max-w-[17rem]">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r="45" className="fill-none stroke-slate-800" strokeWidth="6" />
            <circle cx="50" cy="50" r="45" className={`fill-none ${style.ring}`} strokeWidth="6" strokeLinecap="round" strokeDasharray={283} strokeDashoffset={283 * (1 - ringPct)} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <span className={`font-mono font-black tabular-nums ${mode === 'stopwatch' ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl'}`}>{bigTime}</span>
            <span className="mt-1 text-sm font-semibold text-slate-300">{sub}</span>
          </div>
        </div>

        {mode === 'amrap' && (
          <div className="mt-4 flex w-full items-center gap-2">
            <IconButton icon={Minus} label="Remove a round" onClick={() => setAmrapRounds((n) => Math.max(0, n - 1))} disabled={!amrapRounds} className="h-14 w-14 bg-slate-800 ring-1 ring-white/10" />
            <button type="button" onClick={() => setAmrapRounds((n) => n + 1)} className="h-14 flex-1 rounded-2xl bg-emerald-500 text-lg font-black transition hover:brightness-110 active:scale-[0.98]">
              Rounds Completed (+1)
            </button>
          </div>
        )}

        <div className="mt-5 flex w-full gap-2">
          {running
            ? <Button size="lg" variant="secondary" icon={Pause} onClick={clock.pause} className="flex-1">Pause</Button>
            : <Button size="lg" icon={Play} onClick={startOrResume} className="flex-1">{clock.status === 'paused' ? 'Resume' : clock.status === 'done' ? 'Go again' : 'Start'}</Button>}
          {mode === 'stopwatch' && running && <Button size="lg" variant="secondary" icon={Flag} onClick={lap} className="flex-1">Lap</Button>}
          {clock.status !== 'idle' && !(mode === 'stopwatch' && running) && <Button size="lg" variant="ghost" icon={RotateCcw} onClick={resetAll}>Reset</Button>}
        </div>
      </div>

      {/* Settings */}
      {mode !== 'stopwatch' && (
        <Card className="p-4">
          <p className="mb-3 inline-flex items-center gap-2 text-sm font-bold"><TimerIcon className="h-4 w-4 text-cyan-300" aria-hidden="true" />{MODES.find((m) => m.value === mode).label} settings{!editable && <span className="text-xs font-medium text-slate-400"> · reset to change</span>}</p>
          <div className={`grid gap-3 ${mode === 'tabata' ? 'grid-cols-1 min-[400px]:grid-cols-3' : mode === 'emom' ? 'grid-cols-1 min-[400px]:grid-cols-2' : 'grid-cols-1'}`}>
            {mode === 'emom' && <>
              <Stepper label="Total time" value={cfg.minutes} min={1} max={90} suffix="min" onChange={(v) => setCfg({ minutes: v })} disabled={!editable} />
              <Stepper label="Interval" value={cfg.interval} min={10} max={300} step={5} suffix="s" onChange={(v) => setCfg({ interval: v })} disabled={!editable} />
            </>}
            {mode === 'amrap' && <Stepper label="Time cap" value={cfg.minutes} min={1} max={90} suffix="min" onChange={(v) => setCfg({ minutes: v })} disabled={!editable} />}
            {mode === 'tabata' && <>
              <Stepper label="Work" value={cfg.work} min={5} max={300} step={5} suffix="s" onChange={(v) => setCfg({ work: v })} disabled={!editable} />
              <Stepper label="Rest" value={cfg.rest} min={0} max={300} step={5} suffix="s" onChange={(v) => setCfg({ rest: v })} disabled={!editable} />
              <Stepper label="Rounds" value={cfg.rounds} min={1} max={50} suffix="" onChange={(v) => setCfg({ rounds: v })} disabled={!editable} />
            </>}
          </div>
          {mode === 'tabata' && editable && (cfg.work !== 20 || cfg.rest !== 10 || cfg.rounds !== 8) && (
            <button type="button" onClick={() => setCfg({ work: 20, rest: 10, rounds: 8 })} className="mt-3 text-sm font-semibold text-cyan-300 hover:text-cyan-200">Back to classic 20/10 × 8</button>
          )}
        </Card>
      )}

      {mode === 'stopwatch' && laps.length > 0 && (
        <Card className="divide-y divide-white/5">
          {laps.map((l, i) => (
            <div key={l.at} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span className="font-semibold text-slate-300">Lap {laps.length - i}</span>
              <span className="font-mono tabular-nums">{fmt(l.split / 1000, true)}</span>
              <span className="font-mono text-slate-400 tabular-nums">{fmt(l.at / 1000, true)}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
