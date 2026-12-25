import { useCallback, useEffect, useRef, useState } from 'react'
import { CalendarDays, Dumbbell, Flame, LayoutDashboard, Wrench, CircleCheck, Settings, Palette, Timer } from 'lucide-react'
import { AppDataProvider } from './hooks/AppData'
import { UIContext } from './hooks/ui'
import Dashboard from './views/Dashboard'
import Workouts from './views/Workouts'
import CalendarView from './views/Calendar'
import Builder from './views/Builder'
import Warmups from './views/Warmups'
import TimerView from './views/Timer'
import WorkoutDetail from './components/WorkoutDetail'
import ScheduleModal from './components/ScheduleModal'
import Player from './components/Player'
import { Avatar, Onboarding, ProfileModal } from './components/Profile'
import { useAppData } from './hooks/AppData'
import { SyncProvider } from './hooks/Sync'
import SettingsModal, { ThemeModal } from './components/Settings'
import InstallBanner from './components/InstallBanner'
import { readSession } from './lib/session'
import { applyTheme, readTheme } from './lib/theme'
import { useReminders } from './hooks/useNative'

const TABS = [
  { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { id: 'workouts', label: 'Workouts', short: 'Workouts', icon: Dumbbell },
  { id: 'calendar', label: 'Calendar', short: 'Calendar', icon: CalendarDays },
  { id: 'builder', label: 'Builder', short: 'Builder', icon: Wrench },
  { id: 'warmups', label: 'Warmups & Stretches', short: 'Warmups', icon: Flame },
  { id: 'timer', label: 'Circuit Timer', short: 'Timer', icon: Timer },
]


function Logo({ compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950">
        <Dumbbell className="h-5 w-5" aria-hidden="true" />
      </div>
      {!compact && (
        <div className="leading-none">
          <div className="text-lg font-black tracking-tight">IRON <span className="text-emerald-400">&amp;</span> FLOW</div>
          <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] whitespace-nowrap text-slate-500">Train · Recover · Repeat</div>
        </div>
      )}
    </div>
  )
}

function Shell() {
  const [tab, setTab] = useState('dashboard')
  const [tabParams, setTabParams] = useState({})
  const [detailId, setDetailId] = useState(null)
  const [detailPlan, setDetailPlan] = useState(null) // the calendar entry the detail was opened from, if any
  const [scheduleState, setScheduleState] = useState(null) // { workoutId, date }
  // { workoutId, scheduledEntryId, key }. Starts with the workout that was in progress when the app last closed, if any.
  const [player, setPlayer] = useState(() => {
    const saved = readSession()
    return saved && { workout: saved.workout, scheduledEntryId: saved.scheduledEntryId, resume: saved, key: 'resumed' }
  })
  const [toastMsg, setToastMsg] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { profile } = useAppData()
  const toastTimer = useRef(null)
  const mainRef = useRef(null)

  const toast = useCallback((msg) => {
    setToastMsg(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastMsg(null), 2600)
  }, [])
  useEffect(() => () => clearTimeout(toastTimer.current), [])
  const resumed = !!player?.resume
  useEffect(() => { if (resumed) toast('Picked up where you left off') }, [resumed, toast])

  const [theme, setThemeState] = useState(readTheme)
  useEffect(() => { applyTheme(theme) }, [theme])
  const [reminders, setReminders] = useReminders()

  const goTo = useCallback((id, params = {}) => {
    setTab(id)
    setTabParams({ ...params, nonce: Date.now() })
    setDetailId(null)
    window.scrollTo({ top: 0 })
    document.getElementById('root')?.scrollTo?.({ top: 0 })
  }, [])

  const startWorkout = useCallback((workoutId, opts = {}) => {
    setDetailId(null)
    setPlayer({ workoutId, workout: opts.workout || null, autostart: !!opts.autostart, scheduledEntryId: opts.scheduledEntryId || null, warmup: opts.warmup, stretch: opts.stretch, minutes: opts.minutes || null, plan: opts.plan || null, key: Date.now() })
  }, [])

  const ui = {
    tab, tabParams, goTo, toast, startWorkout,
    openDetail: (id, plan = null) => { setDetailId(id); setDetailPlan(plan) },
    openSchedule: (workoutId, date) => setScheduleState({ workoutId, date }),
    openProfile: () => setProfileOpen(true),
    openSettings: () => setSettingsOpen(true),
    theme, setTheme: setThemeState,
    reminders, setReminders,
  }

  return (
    <UIContext.Provider value={ui}>
      <div className="app-glow min-h-dvh bg-slate-950">
        {/* Desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-slate-950/90 px-4 py-6 backdrop-blur md:flex">
          <div className="flex items-center justify-between gap-2 px-2">
            <Logo />
            <button type="button" onClick={() => setSettingsOpen('theme')} aria-label="App theme" title="App theme" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-white/10 hover:text-white">
              <Palette className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => goTo(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${active ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {label}
                </button>
              )
            })}
          </nav>
          <button type="button" onClick={() => setSettingsOpen(true)} className="mt-auto flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-400 transition-colors hover:bg-white/5 hover:text-white">
            <Settings className="h-5 w-5" aria-hidden="true" />Settings
          </button>
          <button type="button" onClick={() => setProfileOpen(true)} className="mt-2 flex items-center gap-3 rounded-2xl bg-slate-900 p-3 text-left ring-1 ring-white/10 transition hover:bg-slate-800">
            <Avatar size="sm" decorative />
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">{profile.name || 'Your profile'}</span>
              <span className="block truncate text-xs text-slate-400">{profile.goal} · {profile.level}</span>
            </span>
          </button>
        </aside>

        {/* Mobile header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-slate-950/85 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur md:hidden">
          <Logo />
          <div className="flex items-center gap-0.5">
            <button type="button" onClick={() => setSettingsOpen('theme')} aria-label="App theme" title="App theme" className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white">
              <Palette className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => setSettingsOpen(true)} aria-label="Settings" title="Settings" className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white">
              <Settings className="h-5 w-5" aria-hidden="true" />
            </button>
            <Avatar onClick={() => setProfileOpen(true)} />
          </div>
        </header>

        <main ref={mainRef} className="md:pl-64">
          <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 md:pb-12 md:pt-8 lg:px-10">
            {tab === 'dashboard' && <Dashboard />}
            {tab === 'workouts' && <Workouts />}
            {tab === 'calendar' && <CalendarView key={tabParams.nonce} params={tabParams} />}
            {tab === 'builder' && <Builder key={tabParams.nonce} params={tabParams} />}
            {tab === 'warmups' && <Warmups />}
            {tab === 'timer' && <TimerView />}
          </div>
        </main>

        {/* Mobile bottom tab bar */}
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-slate-950/95 backdrop-blur md:hidden pb-safe" aria-label="Main">
          <div className="grid grid-cols-6">
            {TABS.map(({ id, short, icon: Icon }) => {
              const active = tab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => goTo(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center gap-1 px-0.5 py-2.5 text-[10px] font-semibold transition-colors ${active ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {short}
                </button>
              )
            })}
          </div>
        </nav>

        <WorkoutDetail workoutId={detailId} plan={detailPlan} onClose={() => setDetailId(null)} />
        <ScheduleModal state={scheduleState} onClose={() => setScheduleState(null)} />
        {profileOpen && <ProfileModal open onClose={() => setProfileOpen(false)} />}
        {settingsOpen === true && <SettingsModal onClose={() => setSettingsOpen(false)} />}
        {settingsOpen === 'theme' && <ThemeModal onClose={() => setSettingsOpen(false)} />}
        {!profile.onboarded && <Onboarding />}
        {profile.onboarded && !player && <InstallBanner />}
        {player && <Player key={player.key} config={player} onExit={() => setPlayer(null)} />}

        {toastMsg && (
          <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 md:bottom-8" role="status" aria-live="polite">
            <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-2xl">
              <CircleCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              {toastMsg}
            </div>
          </div>
        )}
      </div>
    </UIContext.Provider>
  )
}

export default function App() {
  return (
    <AppDataProvider>
      <SyncProvider>
        <Shell />
      </SyncProvider>
    </AppDataProvider>
  )
}
