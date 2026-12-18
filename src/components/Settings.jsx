import { useRef, useState } from 'react'
import { Download, Moon, Sun, Upload, Volume2, VolumeX, Weight } from 'lucide-react'
import { useAppData } from '../hooks/AppData'
import { useUI } from '../hooks/ui'
import { Button, Modal, Segmented } from './ui'

function Row({ icon: Icon, title, sub, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-cyan-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>
        <span className="min-w-0">
          <span className="block font-semibold">{title}</span>
          {sub && <span className="block text-xs text-slate-400">{sub}</span>}
        </span>
      </div>
      {children}
    </div>
  )
}

export function downloadBackupFile(json) {
  const blob = new Blob([json], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `iron-and-flow-backup-${new Date().toLocaleDateString('en-CA')}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export default function SettingsModal({ onClose }) {
  const { profile, updateProfile, muted, setMuted, exportData, importData, personalRecords } = useAppData()
  const { toast } = useUI()
  const fileRef = useRef(null)
  const [error, setError] = useState(null)
  const prCount = Object.keys(personalRecords).length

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
        <Row icon={profile.theme === 'light' ? Sun : Moon} title="Appearance" sub="Dark or light mode">
          <Segmented
            options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]}
            value={profile.theme === 'light' ? 'light' : 'dark'}
            onChange={(v) => updateProfile({ theme: v })}
          />
        </Row>
        <Row icon={Weight} title="Weight unit" sub="Used for logging and PRs">
          <Segmented
            options={[{ value: 'lb', label: 'lbs' }, { value: 'kg', label: 'kg' }]}
            value={profile.unit}
            onChange={(v) => updateProfile({ unit: v })}
          />
        </Row>
        <Row icon={muted ? VolumeX : Volume2} title="Timer beeps" sub="3-2-1 countdown and finish chime">
          <Segmented
            options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
            value={muted ? 'off' : 'on'}
            onChange={(v) => setMuted(v === 'off')}
          />
        </Row>
        <div className="py-4">
          <p className="font-semibold">Backup &amp; restore</p>
          <p className="mt-0.5 text-xs text-slate-400">A .json file with your calendar, history, custom workouts{prCount ? ` and ${prCount} personal records` : ' and PRs'}.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="sm" variant="secondary" icon={Download} onClick={() => { downloadBackupFile(exportData()); toast('Backup saved') }}>Export Data</Button>
            <Button size="sm" variant="secondary" icon={Upload} onClick={() => fileRef.current?.click()}>Import Data</Button>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onImport} aria-label="Choose a backup file" />
          <p className="mt-2 text-xs text-slate-500">Importing replaces the data on this device.</p>
          {error && <p className="mt-2 text-sm text-rose-300">{error}</p>}
        </div>
      </div>
    </Modal>
  )
}
