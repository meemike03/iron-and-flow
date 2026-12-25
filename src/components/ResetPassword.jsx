import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { setNewPassword } from '../lib/supabase'
import { Button } from './ui'

const openApp = () => window.location.replace(window.location.pathname)

/** Where the "reset password" email link lands. `tokens` is null when the link has expired or was already used. */
export default function ResetPassword({ tokens }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    if (password.length < 6) { setError('Use at least 6 characters.'); return }
    setBusy(true)
    setError(null)
    const res = await setNewPassword(tokens, password)
    setBusy(false)
    if (res.error) setError(res.error)
    else setDone(true)
  }

  const title = done ? 'Password changed' : tokens ? 'Choose a new password' : 'This link has expired'
  return (
    <main className="app-glow flex min-h-dvh flex-col justify-center bg-slate-950 px-5 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950">
          <KeyRound className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-3xl font-black leading-tight">{title}</h1>
        {done && <p className="mt-2 text-slate-300">Log in with your new password. If you use Iron &amp; Flow from your home screen, go back to it and log in there.</p>}
        {!done && !tokens && <p className="mt-2 text-slate-300">Reset links work once and only for a short time. Open the app, go to Log in and tap Forgot password to get a new one.</p>}
        {!done && tokens ? (
          <form onSubmit={submit} className="mt-6 flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-sm text-slate-300">New password (6+ characters)</span>
              <input
                id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl bg-slate-800 px-3 text-base text-white ring-1 ring-inset ring-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-400"
              />
            </label>
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            <Button type="submit" size="lg" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</Button>
          </form>
        ) : (
          <Button size="lg" className="mt-6 w-full" onClick={openApp}>Open Iron &amp; Flow</Button>
        )}
      </div>
    </main>
  )
}
