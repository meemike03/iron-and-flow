import { useState } from 'react'
import { Cloud, CloudOff, LogOut, RefreshCw } from 'lucide-react'
import { useSync } from '../hooks/Sync'
import { Button, Segmented } from './ui'

function ago(d) {
  if (!d) return 'not yet'
  const s = Math.round((Date.now() - d.getTime()) / 1000)
  if (s < 10) return 'just now'
  if (s < 60) return `${s}s ago`
  const m = Math.round(s / 60)
  return m < 60 ? `${m} min ago` : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

const input = 'h-12 w-full rounded-xl bg-slate-800 px-3 text-base text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400'

export function AccountForm({ initialMode = 'signup', onDone }) {
  const { signUp, signIn, resetPassword } = useSync()
  const [mode, setMode] = useState(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null) // { type: 'error' | 'info', text }

  const submit = async (e) => {
    e.preventDefault()
    if (!email.trim() || password.length < 6) {
      setMsg({ type: 'error', text: 'Enter your email and a password of at least 6 characters.' })
      return
    }
    setBusy(true)
    setMsg(null)
    const res = mode === 'signup' ? await signUp(email.trim(), password) : await signIn(email.trim(), password)
    setBusy(false)
    if (res.error) setMsg({ type: 'error', text: res.error })
    else if (res.confirm) setMsg({ type: 'info', text: 'Almost done: check your email and tap the confirm link, then log in here.' })
    else onDone?.()
  }

  const forgot = async () => {
    if (!email.trim()) { setMsg({ type: 'error', text: 'Type your email above first.' }); return }
    const res = await resetPassword(email.trim())
    setMsg(res.error ? { type: 'error', text: res.error } : { type: 'info', text: 'Check your email for a password reset link.' })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Segmented className="w-full" options={[{ value: 'signup', label: 'Create account' }, { value: 'login', label: 'Log in' }]} value={mode} onChange={(m) => { setMode(m); setMsg(null) }} />
      <input id="account-email" type="email" inputMode="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
      <input id="account-password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={mode === 'signup' ? 'Choose a password (6+ characters)' : 'Password'} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
      {msg && <p className={`text-sm ${msg.type === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>{msg.text}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'}</Button>
      {mode === 'login' && <button type="button" onClick={forgot} className="text-sm font-semibold text-cyan-300 hover:text-cyan-200">Forgot password?</button>}
    </form>
  )
}

export function AccountPanel() {
  const sync = useSync()
  if (!sync?.enabled) return null
  const { user, status, lastSynced, error, syncNow, signOut } = sync

  if (!user) {
    return (
      <div className="mt-6 border-t border-white/10 pt-5">
        <h3 className="inline-flex items-center gap-2 font-bold"><Cloud className="h-4 w-4 text-cyan-300" aria-hidden="true" />Account &amp; sync</h3>
        <p className="mb-3 mt-1 text-sm text-slate-400">Create an account to keep your workouts safe and synced between your phone and computer.</p>
        <AccountForm />
      </div>
    )
  }

  return (
    <div className="mt-6 border-t border-white/10 pt-5">
      <h3 className="inline-flex items-center gap-2 font-bold">
        {status === 'error' ? <CloudOff className="h-4 w-4 text-rose-300" aria-hidden="true" /> : <Cloud className="h-4 w-4 text-emerald-300" aria-hidden="true" />}
        Account &amp; sync
      </h3>
      <p className="mt-1 truncate text-sm text-slate-300">Signed in as <b>{user.email}</b></p>
      <p className={`text-xs ${status === 'error' ? 'text-rose-300' : 'text-slate-400'}`}>
        {status === 'syncing' ? 'Syncing…' : status === 'error' ? error : `Synced ${ago(lastSynced)}`}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button size="sm" variant="secondary" icon={RefreshCw} disabled={status === 'syncing'} onClick={syncNow}>Sync now</Button>
        <Button size="sm" variant="ghost" icon={LogOut} onClick={signOut}>Log out</Button>
      </div>
    </div>
  )
}
