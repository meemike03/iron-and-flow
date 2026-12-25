import { useState } from 'react'
import { ClipboardCopy, Download, Dumbbell, RotateCcw, Smartphone, Upload, WandSparkles } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { GOALS, generatePlan } from '../lib/planner'
import { Button, Modal, Segmented, Select } from './ui'
import { AccountForm, AccountPanel } from './Account'
import { useSync } from '../hooks/Sync'

const isStandalone = () => {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
  } catch {
    return false
  }
}

export function initials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return null
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase()
}

export function Avatar({ onClick, size = 'md', decorative = false }) {
  const { profile } = useAppData()
  const ini = initials(profile.name)
  const dim = size === 'sm' ? 'h-9 w-9 text-sm' : 'h-10 w-10 text-sm'
  if (decorative) {
    return (
      <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 font-black text-slate-950 ${dim}`}>
        {ini || <Dumbbell className="h-4 w-4" />}
      </span>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open your profile"
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 font-black text-slate-950 ring-2 ring-slate-950 transition hover:brightness-110 ${dim}`}
    >
      {ini || <Dumbbell className="h-4 w-4" aria-hidden="true" />}
    </button>
  )
}

function ProfileFields({ draft, setDraft }) {
  const set = (k) => (v) => setDraft((d) => ({ ...d, [k]: v }))
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-400">Your name</span>
        <input
          id="profile-name"
          value={draft.name}
          onChange={(e) => set('name')(e.target.value)}
          placeholder="What should we call you?"
          maxLength={30}
          autoComplete="given-name"
          className="h-12 rounded-xl bg-slate-800 px-3 text-base text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
        />
      </label>
      <Select label="Main goal" value={draft.goal} onChange={set('goal')} options={GOALS} />
      <div>
        <p className="mb-1 text-xs font-medium text-slate-400">Experience</p>
        <Segmented className="w-full" options={['Beginner', 'Intermediate', 'Advanced']} value={draft.level} onChange={set('level')} />
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-slate-400">Training days per week</p>
        <Segmented className="w-full" options={[3, 4, 5, 6].map((n) => ({ value: n, label: `${n}` }))} value={draft.daysPerWeek} onChange={set('daysPerWeek')} />
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-slate-400">Weight unit</p>
        <Segmented className="w-full" options={[{ value: 'lb', label: 'Pounds (lb)' }, { value: 'kg', label: 'Kilograms (kg)' }]} value={draft.unit} onChange={set('unit')} />
      </div>
    </div>
  )
}

/** First-run setup, shown full screen until the user finishes or skips it. */
export function Onboarding() {
  const { profile, updateProfile, applyPlan } = useAppData()
  const { toast } = useUI()
  const [draft, setDraft] = useState(profile)
  const [makePlan, setMakePlan] = useState(true)
  const [loggingIn, setLoggingIn] = useState(false)
  const sync = useSync()

  const finish = (skip = false) => {
    updateProfile({ ...(skip ? {} : draft), onboarded: true })
    if (!skip && makePlan) {
      applyPlan(generatePlan({ goal: draft.goal, daysPerWeek: draft.daysPerWeek, level: draft.level, warmup: draft.warmupStyle || 'regular', stretch: draft.stretchStyle || 'regular' }))
      toast('Your 4-week plan is on the calendar')
    }
  }

  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto app-glow bg-slate-950" role="dialog" aria-modal="true" aria-label="Set up your profile">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-5 pb-8 pt-[max(2.5rem,env(safe-area-inset-top))]">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950">
          <Dumbbell className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-3xl font-black leading-tight">Welcome to IRON <span className="text-emerald-400">&amp;</span> FLOW</h1>
        <p className="mt-2 text-slate-400">Tell us a little about you and we'll set the app up around your training.</p>
        {sync?.enabled && !sync.user && (
          <div className="mt-6 rounded-2xl bg-slate-900 p-4 ring-1 ring-white/10">
            {loggingIn ? (
              <>
                <p className="mb-3 font-semibold">Log in to bring back your data</p>
                <AccountForm initialMode="login" />
                <button type="button" onClick={() => setLoggingIn(false)} className="mt-3 w-full text-sm text-slate-400 hover:text-white">I'm new here</button>
              </>
            ) : (
              <button type="button" onClick={() => setLoggingIn(true)} className="w-full text-left text-sm text-slate-300">
                Already have an account? <span className="font-semibold text-cyan-300">Log in</span>
              </button>
            )}
          </div>
        )}
        <div className="mt-7"><ProfileFields draft={draft} setDraft={setDraft} /></div>
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl bg-slate-900 p-4 ring-1 ring-white/10">
          <input type="checkbox" checked={makePlan} onChange={(e) => setMakePlan(e.target.checked)} className="mt-1 h-5 w-5 accent-emerald-500" />
          <span>
            <span className="block font-semibold">Build my first 4 weeks</span>
            <span className="block text-sm text-slate-400">Fill the calendar with workouts and recovery days that match your answers.</span>
          </span>
        </label>
        <div className="mt-auto flex flex-col gap-2 pt-8">
          <Button size="lg" icon={WandSparkles} onClick={() => finish(false)}>{draft.name.trim() ? `Let's go, ${draft.name.trim().split(/\s+/)[0]}` : "Let's go"}</Button>
          <Button variant="ghost" onClick={() => finish(true)}>Skip for now</Button>
        </div>
      </div>
    </div>
  )
}

export function ProfileModal({ open, onClose }) {
  const { profile, updateProfile, exportData, importData, resetAll, stats } = useAppData()
  const { toast } = useUI()
  const signedIn = !!useSync()?.user
  const [draft, setDraft] = useState(profile)
  const [restoreText, setRestoreText] = useState('')
  const [showRestore, setShowRestore] = useState(false)
  const [restoreError, setRestoreError] = useState(null)
  const [confirmReset, setConfirmReset] = useState(false)
  if (!open) return null

  const save = () => { updateProfile({ ...draft, name: draft.name.trim() }); toast('Profile saved'); onClose() }

  const copyBackup = async () => {
    try {
      await navigator.clipboard.writeText(exportData())
      toast('Backup copied. Paste it somewhere safe.')
    } catch {
      setShowRestore(true)
      setRestoreText(exportData())
      toast('Copy the text in the box below')
    }
  }

  const downloadBackup = () => {
    try {
      const blob = new Blob([exportData()], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `iron-and-flow-backup-${new Date().toLocaleDateString('en-CA')}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } catch {
      copyBackup()
    }
  }

  const restore = () => {
    const err = importData(restoreText.trim())
    if (err) { setRestoreError(err); return }
    toast('Backup restored')
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Your profile"
      footer={<Button className="w-full" onClick={save}>Save profile</Button>}
    >
      <div className="mb-5 grid grid-cols-3 gap-2 text-center">
        {[['Sessions', stats.total], ['Day streak', stats.dayStreak], ['Best streak', stats.bestDayStreak]].map(([l, v]) => (
          <div key={l} className="rounded-xl bg-slate-800/60 p-3 ring-1 ring-white/5">
            <p className="text-xl font-black tabular-nums">{v}</p>
            <p className="text-[11px] text-slate-400">{l}</p>
          </div>
        ))}
      </div>
      <div className="-mt-6 mb-6"><AccountPanel onLeft={onClose} /></div>
      <ProfileFields draft={draft} setDraft={setDraft} />

      {!isStandalone() && (
        <div className="mt-6 rounded-2xl bg-emerald-500/10 p-4 ring-1 ring-emerald-500/25">
          <h3 className="inline-flex items-center gap-2 font-bold"><Smartphone className="h-4 w-4 text-emerald-300" aria-hidden="true" />Put it on your home screen</h3>
          <p className="mt-1 text-sm text-slate-300">On iPhone, open the app's link in Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>. It opens full screen like a normal app and works offline.</p>
        </div>
      )}

      <div className="mt-6 border-t border-white/10 pt-5">
        <h3 className="font-bold">Backup your data</h3>
        <p className="mt-1 text-sm text-slate-400">{signedIn ? 'Your workouts are saved to your account. You can also keep your own copy.' : 'Your workouts live on this device only. Save a backup to move them to a new phone or keep them safe.'}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="sm" variant="secondary" icon={Download} onClick={downloadBackup}>Save backup</Button>
          <Button size="sm" variant="secondary" icon={ClipboardCopy} onClick={copyBackup}>Copy backup</Button>
        </div>
        <Button size="sm" variant="ghost" icon={Upload} className="mt-2 w-full" onClick={() => setShowRestore((s) => !s)}>Restore from a backup</Button>
        {showRestore && (
          <div className="mt-2 flex flex-col gap-2">
            <textarea
              value={restoreText}
              onChange={(e) => { setRestoreText(e.target.value); setRestoreError(null) }}
              placeholder="Paste your backup text here"
              rows={4}
              className="w-full rounded-xl bg-slate-800 p-3 font-mono text-xs text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            <label className="text-sm text-slate-400">
              Or choose a backup file{' '}
              <input type="file" accept="application/json,.json" className="mt-1 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-slate-700 file:px-3 file:py-2 file:text-white" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setRestoreText(await f.text()); setRestoreError(null) } }} />
            </label>
            {restoreError && <p className="text-sm text-rose-300">{restoreError}</p>}
            <Button size="sm" variant="cyan" disabled={!restoreText.trim()} onClick={restore}>Restore (replaces current data)</Button>
          </div>
        )}
      </div>

      <div className="mt-6 border-t border-white/10 pt-5">
        {confirmReset ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-rose-200">This erases your profile, history, plan and custom workouts {signedIn ? 'on all your devices and in your account. Your login stays.' : 'on this device.'}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="danger" onClick={() => { resetAll({ everywhere: signedIn }); onClose() }}>Erase everything</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="ghost" icon={RotateCcw} className="w-full text-rose-300" onClick={() => setConfirmReset(true)}>Reset all data</Button>
        )}
      </div>
    </Modal>
  )
}
