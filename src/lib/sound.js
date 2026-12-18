// Tiny Web Audio beeps. No audio files. One shared AudioContext, unlocked on the first tap (needed on iOS).
let ctx = null

function getCtx() {
  if (ctx) return ctx
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  try { ctx = new Ctx() } catch { ctx = null }
  return ctx
}

export function unlockAudio() {
  const c = getCtx()
  if (c && c.state === 'suspended') c.resume().catch(() => {})
}

if (typeof window !== 'undefined') {
  const once = () => { unlockAudio(); window.removeEventListener('pointerdown', once) }
  window.addEventListener('pointerdown', once)
}

function tone(freq, start, dur, vol) {
  const c = getCtx()
  if (!c) return
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  const t = c.currentTime + start
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

/** Short tick for the final 3, 2, 1 seconds. */
export function beep() {
  try { unlockAudio(); tone(660, 0, 0.12, 0.18) } catch { /* no audio */ }
}

/** Higher two-note chime when a timer hits zero. */
export function chime() {
  try { unlockAudio(); tone(1046, 0, 0.18, 0.22); tone(1568, 0.14, 0.32, 0.2) } catch { /* no audio */ }
}
