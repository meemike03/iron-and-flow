import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Accurate countdown driven by a target timestamp (doesn't drift when the tab is throttled).
 * All intervals are cleared on stop and on unmount.
 */
export function useCountdown(onComplete) {
  const [remaining, setRemaining] = useState(0)
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('idle') // idle | running | paused
  const endAt = useRef(0)
  const left = useRef(0)
  const interval = useRef(null)
  const completeRef = useRef(onComplete)
  useEffect(() => { completeRef.current = onComplete }, [onComplete])

  const clear = () => {
    if (interval.current) clearInterval(interval.current)
    interval.current = null
  }

  const tick = useCallback(() => {
    const ms = Math.max(0, endAt.current - Date.now())
    const secs = Math.ceil(ms / 1000)
    setRemaining(secs)
    if (ms <= 0) {
      clear()
      setStatus('idle')
      completeRef.current?.()
    }
  }, [])

  const run = useCallback((seconds) => {
    clear()
    endAt.current = Date.now() + seconds * 1000
    setRemaining(Math.ceil(seconds))
    setStatus('running')
    interval.current = setInterval(tick, 200)
  }, [tick])

  const start = useCallback((seconds) => { setTotal(seconds); run(seconds) }, [run])

  const pause = useCallback(() => {
    if (!interval.current) return
    left.current = Math.max(0, endAt.current - Date.now()) / 1000
    clear()
    setStatus('paused')
  }, [])

  const resume = useCallback(() => {
    if (status !== 'paused') return
    run(left.current)
  }, [run, status])

  const add = useCallback((seconds) => {
    setTotal((t) => t + seconds)
    if (status === 'paused') {
      left.current += seconds
      setRemaining(Math.ceil(left.current))
    } else if (status === 'running') {
      endAt.current += seconds * 1000
      setRemaining(Math.ceil((endAt.current - Date.now()) / 1000))
    }
  }, [status])

  const stop = useCallback(() => {
    clear()
    setStatus('idle')
    setRemaining(0)
  }, [])

  useEffect(() => clear, [])

  return { remaining, total, status, start, pause, resume, add, stop, active: status !== 'idle' }
}

/** Seconds elapsed since `startedAt` (ms timestamp), ticking each second. Cleans up on unmount. */
export function useElapsed(startedAt) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  return Math.max(0, Math.floor((now - startedAt) / 1000))
}

/** Short beep + vibration when a timer ends. Fails silently where unsupported. */
export function cue() {
  try {
    navigator.vibrate?.(200)
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc.connect(gain).connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.35)
    osc.onended = () => ctx.close()
  } catch {
    // no audio available
  }
}
