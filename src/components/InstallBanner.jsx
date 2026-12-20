import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'
import { isStandalone } from '../lib/supabase'

const KEY = 'ironflow:installDismissed'
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Tells visitors how to install the app to their home screen. Hidden once installed or dismissed. */
export default function InstallBanner() {
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(KEY) === '1' } catch { return false }
  })
  const [prompt, setPrompt] = useState(null) // Android/Chrome install prompt
  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  if (dismissed || isStandalone() || (!isIOS() && !prompt)) return null
  const close = () => {
    try { localStorage.setItem(KEY, '1') } catch { /* storage blocked */ }
    setDismissed(true)
  }

  return (
    <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 md:bottom-6 md:left-auto md:right-6 md:w-96" role="region" aria-label="Install the app">
      <div className="flex items-start gap-3 rounded-2xl bg-slate-900 p-3.5 shadow-2xl ring-1 ring-emerald-400/40">
        <img src="./apple-touch-icon.png" alt="" className="h-11 w-11 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-bold">Get the Iron &amp; Flow app</p>
          {prompt ? (
            <p className="mt-0.5 text-slate-300">Install it for full screen and offline workouts.</p>
          ) : (
            <p className="mt-0.5 text-slate-300">
              Tap <Share className="inline h-4 w-4 -translate-y-px text-cyan-300" aria-label="Share" /> Share (or <b>⋯</b>), then <b>Add to Home Screen</b>.
            </p>
          )}
          {prompt && (
            <button type="button" onClick={async () => { prompt.prompt(); await prompt.userChoice.catch(() => null); setPrompt(null); close() }} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />Install
            </button>
          )}
        </div>
        <button type="button" onClick={close} aria-label="Dismiss install tip" className="-m-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
