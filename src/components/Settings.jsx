import { useRef, useState } from 'react'
import { BellRing, Check, MessageSquareHeart, Download, Flame, Palette, Snowflake, Upload, Volume2, VolumeX, Weight } from 'lucide-react'
import { THEMES } from '../lib/theme'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { Button, Modal, Segmented } from './ui'
import FeedbackModal from './Feedback'
import { PrivacyLink } from './Account'
import { allowNotifications, isNative } from '../lib/native'
import { saveBackupFile } from '../lib/backup'

function Row({ icon: Icon, title, sub, children, stacked = false }) {
  if (stacked) {
    return (
      <div className="py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-cyan-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>
          <span className="min-w-0">
            <span className="block font-semibold">{title}</span>
            {sub && <span className="block text-xs text-slate-400">{sub}</span>}
          </span>
        </div>
        <div className="mt-3">{children}</div>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-cyan-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>
        <span className="min-w-0">
          <span className="block font-semibold">{title}</span>
          {sub && <span className="block text-xs text-slate-400">{sub}</span>}
        </span>
      </div>
      <div className="ml-auto">{children}</div>
    </div>
  )
}

function ThemePicker() {
  const { theme, setTheme } = useUI()
  const current = THEMES.find((t) => t.id === theme)
  const [group, setGroup] = useState(current?.light ? 'light' : 'dark')
  const list = THEMES.filter((t) => (group === 'light' ? t.light : !t.light))
  return (
    <>
    <Segmented
      className="mb-4 w-full"
      options={[{ value: 'dark', label: `Dark Themes (${THEMES.filter((t) => !t.light).length})` }, { value: 'light', label: `Light Themes (${THEMES.filter((t) => t.light).length})` }]}
      value={group} onChange={setGroup}
    />
    <div className="grid grid-cols-2 gap-2.5">
      {list.map((t) => {
        const active = t.id === theme
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setTheme(t.id)}
            aria-pressed={active}
            aria-label={`${t.name} theme`}
            className={`relative overflow-hidden rounded-2xl p-1.5 text-left ring-2 transition ${active ? 'ring-emerald-400' : 'ring-transparent hover:ring-white/20'}`}
          >
            <span className="block rounded-xl p-2.5" style={{ background: t.bg, boxShadow: 'inset 0 0 0 1px rgba(128,128,128,0.25)' }}>
              <span className="block rounded-lg p-2" style={{ background: t.card }}>
                <span className="block h-1.5 w-3/4 rounded-full" style={{ background: t.text, opacity: 0.85 }} />
                <span className="mt-1.5 block h-1.5 w-1/2 rounded-full" style={{ background: t.text, opacity: 0.35 }} />
                <span className="mt-2 block h-3.5 w-12 rounded-md" style={{ background: t.accent }} />
              </span>
            </span>
            <span className="mt-1.5 flex items-center justify-between gap-1 px-1 pb-0.5">
              <span className="truncate text-xs font-bold">{t.name}</span>
              {active && <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500"><Check className="h-3 w-3" aria-hidden="true" /></span>}
            </span>
          </button>
        )
      })}
    </div>
    </>
  )
}

export function ThemeModal({ onClose }) {
  return (
    <Modal open onClose={onClose} title={<span className="inline-flex items-center gap-2"><Palette className="h-5 w-5 text-emerald-300" aria-hidden="true" />App Theme &amp; Background</span>}>
      <p className="mb-3 text-sm text-slate-400">Tap a theme. Every screen changes instantly, and it's saved on this device.</p>
      <ThemePicker />
    </Modal>
  )
}

export default function SettingsModal({ onClose }) {
  const { profile, updateProfile, muted, setMuted, exportData, importData, personalRecords } = useAppData()
  const { toast, reminders, setReminders } = useUI()
  const fileRef = useRef(null)
  const [error, setError] = useState(null)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const prCount = Object.keys(personalRecords).length

  const exportBackup = async () => {
    try {
      await saveBackupFile(exportData())
      if (!isNative) toast('Backup saved')
    } catch {
      toast("Couldn't save the backup. Try again.")
    }
  }

  const turnReminders = async (on) => {
    if (on && !(await allowNotifications())) {
      toast('Turn on notifications for Iron & Flow in iPhone Settings first')
      return
    }
    setReminders({ ...reminders, on })
  }

  const onImport = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const err = importData(await f.text())
    if (err) { setError(err); return }
    setError(null)
    toast('Backup imported')
    onClose()
  }

  return (
    <Modal open onClose={onClose} title="Settings">
      <div className="divide-y divide-white/10">
        <Row icon={Weight} title="Weight unit" sub="Used for logging and PRs">
          <Segmented
            options={[{ value: 'lb', label: 'lbs' }, { value: 'kg', label: 'kg' }]}
            value={profile.unit}
            onChange={(v) => updateProfile({ unit: v })}
          />
        </Row>
        <Row stacked icon={Flame} title="Warmup style" sub="Added before each workout">
          <Segmented
            className="w-full"
            options={[{ value: 'regular', label: 'Regular' }, { value: 'band', label: 'Band' }, { value: 'none', label: 'None' }]}
            value={profile.warmupStyle || 'regular'}
            onChange={(v) => updateProfile({ warmupStyle: v })}
          />
        </Row>
        <Row stacked icon={Snowflake} title="Stretch style" sub="Added after each workout">
          <Segmented
            className="w-full"
            options={[{ value: 'regular', label: 'Regular' }, { value: 'yoga', label: 'Yoga' }, { value: 'none', label: 'None' }]}
            value={profile.stretchStyle || 'regular'}
            onChange={(v) => updateProfile({ stretchStyle: v })}
          />
        </Row>
        <Row icon={muted ? VolumeX : Volume2} title="Timer beeps" sub="3-2-1 countdown and finish chime">
          <Segmented
            options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
            value={muted ? 'off' : 'on'}
            onChange={(v) => setMuted(v === 'off')}
          />
        </Row>
        {isNative && (
          <Row icon={BellRing} title="Workout reminders" sub="On days with a planned workout">
            <div className="flex items-center gap-2">
              {reminders.on && (
                <input type="time" aria-label="Reminder time" value={reminders.time} onChange={(e) => e.target.value && setReminders({ ...reminders, time: e.target.value })} className="h-10 rounded-xl bg-slate-800 px-2 text-base text-white ring-1 ring-inset ring-white/10" />
              )}
              <Segmented options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} value={reminders.on ? 'on' : 'off'} onChange={(v) => turnReminders(v === 'on')} />
            </div>
          </Row>
        )}
        <Row icon={MessageSquareHeart} title="Send feedback" sub="Ideas, bugs, feature requests">
          <Button size="sm" variant="secondary" onClick={() => setFeedbackOpen(true)}>Write</Button>
        </Row>
        <div className="py-4">
          <p className="font-semibold">Backup &amp; restore</p>
          <p className="mt-0.5 text-xs text-slate-400">A .json file with your calendar, history, custom workouts{prCount ? ` and ${prCount} personal records` : ' and PRs'}.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="sm" variant="secondary" icon={Download} onClick={exportBackup}>Export Data</Button>
            <Button size="sm" variant="secondary" icon={Upload} onClick={() => fileRef.current?.click()}>Import Data</Button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onImport} aria-label="Choose a backup file" />
          <p className="mt-2 text-xs text-slate-500">Importing replaces the data on this device.</p>
          {error && <p className="mt-2 text-sm text-rose-300">{error}</p>}
        </div>
        <div className="pt-4 text-center">
          <p className="text-xs text-slate-400">Iron &amp; Flow gives general fitness guidance, not medical advice. Check with a doctor before starting a new program, and stop if something hurts.</p>
          <p className="mt-3 text-sm"><PrivacyLink /></p>
        </div>
      </div>
      {feedbackOpen && <FeedbackModal onClose={() => setFeedbackOpen(false)} />}
    </Modal>
  )
}
