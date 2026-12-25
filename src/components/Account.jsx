import { useState } from 'react'
import { Cloud, CloudOff, LogOut, RefreshCw, Trash2 } from 'lucide-react'
import { useSync } from '../hooks/Sync'
import { Button, Segmented } from './ui'
import { WEB_URL, isNative } from '../lib/native'

function ago(d) {
  if (!d) return 'not yet'
  const s = Math.round((Date.now() - d.getTime()) / 1000)
  if (s < 10) return 'just now'
  if (s < 60) return `${s}s ago`
  const m = Math.round(s / 60)
  return m < 60 ? `${m} min ago` : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function PrivacyLink({ className = '' }) {
  return <a href={isNative ? `${WEB_URL}privacy.html` : './privacy.html'} target="_blank" rel="noreferrer" className={`font-semibold text-cyan-300 hover:text-cyan-200 ${className}`}>Privacy policy</a>
}

const input = 'h-12 w-full rounded-xl bg-slate-800 px-3 text-base text-white ring-1 ring-inset ring-white/10 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400'

export function AccountForm({ initialMode = 'signup', onDone }) {
  const { signUp, signIn, resetPassword, providers, signInWith } = useSync()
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
      {(providers.google || providers.apple) && (
        <>
          {providers.apple && (
            <button type="button" onClick={async () => { const r = await signInWith('apple'); if (r.error) setMsg({ type: 'error', text: r.error }) }} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold text-black hover:bg-slate-100">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path fill="currentColor" d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.02-1.5-2.62-1.7-3.19-1.73-1.36-.14-2.65.8-3.34.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.63 1.11 8.8.73 1.06 1.6 2.25 2.75 2.21 1.1-.04 1.52-.71 2.85-.71s1.71.71 2.88.69c1.19-.02 1.94-1.08 2.67-2.15.84-1.23 1.19-2.42 1.21-2.48-.03-.01-2.32-.89-2.33-3.55ZM14.17 6.15c.61-.74 1.02-1.76.91-2.78-.88.04-1.94.58-2.57 1.32-.56.65-1.06 1.69-.93 2.69.98.08 1.98-.5 2.59-1.23Z"/></svg>
              Continue with Apple
            </button>
          )}
          {providers.google && (
            <button type="button" onClick={async () => { const r = await signInWith('google'); if (r.error) setMsg({ type: 'error', text: r.error }) }} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold text-slate-900 hover:bg-slate-100">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/><path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84Z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52Z"/></svg>
              Continue with Google
            </button>
          )}
          <div className="flex items-center gap-3 text-xs text-slate-500"><span className="h-px flex-1 bg-white/10" />or use email<span className="h-px flex-1 bg-white/10" /></div>
        </>
      )}
      <Segmented className="w-full" options={[{ value: 'signup', label: 'Create account' }, { value: 'login', label: 'Log in' }]} value={mode} onChange={(m) => { setMode(m); setMsg(null) }} />
      <input id="account-email" type="email" inputMode="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
      <input id="account-password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder={mode === 'signup' ? 'Choose a password (6+ characters)' : 'Password'} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
      {msg && <p className={`text-sm ${msg.type === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>{msg.text}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'}</Button>
      {isNative && mode === 'login' && <p className="text-center text-xs text-slate-400">Signed up with Google? Enter that email and tap Forgot password to set a password.</p>}
      {mode === 'login' && <button type="button" onClick={forgot} className="text-sm font-semibold text-cyan-300 hover:text-cyan-200">Forgot password?</button>}
      {mode === 'signup' && <p className="text-center text-xs text-slate-400">We only use your email to sign you in. <PrivacyLink /></p>}
    </form>
  )
}

/** `onLeft` runs after logging out or deleting the account, when this device has been emptied. */
export function AccountPanel({ onLeft }) {
  const sync = useSync()
  const [asking, setAsking] = useState(null) // 'unsaved' | 'delete'
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null)
  if (!sync?.enabled) return null
  const { user, status, lastSynced, error, syncNow, signOut, deleteAccount } = sync
  const run = async (action) => {
    setBusy(true)
    setProblem(null)
    const res = await action()
    setBusy(false)
    setAsking(res.unsaved ? 'unsaved' : null)
    if (res.error) setProblem(res.error)
    else if (!res.unsaved) onLeft?.()
  }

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
        <Button size="sm" variant="secondary" icon={RefreshCw} disabled={busy || status === 'syncing'} onClick={syncNow}>Sync now</Button>
        <Button size="sm" variant="ghost" icon={LogOut} disabled={busy} onClick={() => run(() => signOut())}>Log out</Button>
      </div>
      <p className="mt-2 text-xs text-slate-400">Logging out removes your data from this device. It stays saved in your account.</p>
      {problem && <p role="alert" className="mt-2 text-sm text-rose-300">{problem}</p>}
      {asking === 'unsaved' && (
        <div className="mt-3 rounded-xl bg-amber-400/10 p-3 ring-1 ring-amber-400/30">
          <p className="text-sm text-amber-200">We couldn't save your latest changes to your account. If you log out now, they'll be lost.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => setAsking(null)}>Stay logged in</Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => run(() => signOut({ force: true }))}>Log out anyway</Button>
          </div>
        </div>
      )}
      {asking === 'delete' ? (
        <div className="mt-3 rounded-xl bg-rose-500/10 p-3 ring-1 ring-rose-500/30">
          <p className="text-sm text-rose-200">This permanently deletes your account, history, plan and custom workouts. It can't be undone.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => setAsking(null)}>Keep my account</Button>
            <Button size="sm" variant="danger" disabled={busy} onClick={() => run(deleteAccount)}>{busy ? 'Deleting…' : 'Delete forever'}</Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="ghost" icon={Trash2} disabled={busy} className="mt-2 w-full text-rose-300" onClick={() => { setProblem(null); setAsking('delete') }}>Delete account</Button>
      )}
    </div>
  )
}
