import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { isNative } from './lib/native'

const params = new URLSearchParams(window.location.search)
const handoff = params.get('handoff')
const code = params.get('code')
// Password reset links arrive as #access_token=…&type=recovery, or #error_code=otp_expired once used up.
const hash = new URLSearchParams(window.location.hash.slice(1))
const recovery = hash.get('type') === 'recovery' || hash.get('error_code') === 'otp_expired'
const standalone = window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches

function SheetDone({ ok }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-950 p-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-3xl text-slate-950">{ok ? '✓' : '!'}</div>
      <h1 className="text-2xl font-black">{ok ? "You're signed in" : 'Sign-in hit a snag'}</h1>
      <p className="max-w-xs text-slate-300">
        {ok ? <>Tap <b>Done</b> at the top (or swipe down) to go back to Iron &amp; Flow. It finishes signing you in by itself.</> : 'Go back to the app and try Continue with Google again.'}
      </p>
    </div>
  )
}

// iOS ignores user-scalable=no in Safari; block pinch-zoom gestures directly so the app never zooms.
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false })

const root = createRoot(document.getElementById('root'))

if (recovery) {
  const tokens = hash.get('access_token') && hash.get('refresh_token')
    ? { access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token') }
    : null
  window.history.replaceState(null, '', window.location.pathname) // keep the one-time tokens out of the address bar
  import('./components/ResetPassword.jsx').then(({ default: ResetPassword }) => root.render(<ResetPassword tokens={tokens} />))
} else if (handoff && !standalone) {
  // We're in the Safari sheet that an installed app opened for Google sign-in.
  window.history.replaceState(null, '', window.location.pathname)
  import('./lib/supabase.js').then(({ putHandoff }) => (code ? putHandoff(handoff, code) : false))
    .catch(() => false)
    .then((ok) => root.render(<SheetDone ok={!!ok} />))
} else {
  import('./App.jsx').then(({ default: App }) => root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  ))
  // Send any feedback that couldn't go out earlier.
  import('./lib/feedback.js').then(({ flushFeedback }) => {
    flushFeedback()
    window.addEventListener('online', flushFeedback)
  }).catch(() => {})
}

// Offline support when installed to the home screen. Skipped where service workers aren't allowed.
if (import.meta.env.PROD && !isNative && 'serviceWorker' in navigator) {
  // Home-screen apps resume instead of reloading, so check for a new version whenever the app comes back,
  // and switch to it right away (unless a workout is in progress; then on the next resume).
  const hadController = !!navigator.serviceWorker.controller
  let pending = false
  const busy = () => !!document.querySelector('[aria-label$=" player"]')
  const reloadIfIdle = () => { if (pending && !busy()) { pending = false; window.location.reload() } }
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) { pending = true; reloadIfIdle() } })
  window.addEventListener('load', () => {
    try {
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return
          reloadIfIdle()
          reg.update().catch(() => {})
        })
      }).catch(() => {})
    } catch {
      // not available in this context
    }
  })
}
