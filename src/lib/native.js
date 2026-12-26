// Extras for the App Store app (Capacitor). On the website and in the Google Play app every function here does nothing.
import { Capacitor, CapacitorHttp, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { addDays, dateKey } from './utils'

export const isNative = Capacitor.isNativePlatform()
export const WEB_URL = 'https://ironandflow.vercel.app/'

const REST_ID = 1
const REMINDER_DAYS = 28
const SOUND = 'default' // no file has this name, so iOS plays its standard sound; leave it out and alerts are silent
const quiet = () => {}

/** 'tap' for a ticked set, 'done' for a timer that ran out. */
export async function haptic(kind) {
  if (!isNative) return
  try {
    const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics')
    if (kind === 'done') await Haptics.notification({ type: NotificationType.Success })
    else await Haptics.impact({ style: ImpactStyle.Medium })
  } catch { /* no haptics on this device */ }
}

/** Light or dark status bar text, to match the theme. */
export function matchStatusBar(lightTheme) {
  if (!isNative) return
  SystemBars.setStyle({ style: lightTheme ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(quiet)
}

/** Opens the share sheet with a backup file, since iPhone apps can't download files. */
export async function shareBackup(json, fileName) {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const { uri } = await Filesystem.writeFile({ path: fileName, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 })
  await Share.share({ files: [uri] })
}

/**
 * JSON POST that resolves to { ok, data }. FormSubmit only accepts messages from our activated web address,
 * and the App Store app runs from a local one, so there the request goes out natively under the website's name.
 */
export async function postJson(url, body, { signal, timeout } = {}) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' }
  if (isNative) {
    const res = await CapacitorHttp.post({
      url, data: body, connectTimeout: timeout, readTimeout: timeout,
      headers: { ...headers, Origin: new URL(WEB_URL).origin, Referer: WEB_URL },
    })
    let { data } = res
    if (typeof data === 'string') { try { data = JSON.parse(data) } catch { data = {} } }
    return { ok: res.status >= 200 && res.status < 300, data: data || {} }
  }
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal })
  return { ok: res.ok, data: await res.json().catch(() => ({})) }
}

// Hand back the module, never the plugin itself: a promise that resolves to a Capacitor plugin hangs,
// because the plugin answers to every method name, `then` included.
const loadNotifications = () => import('@capacitor/local-notifications')

/** Asks once; after that it just reports what the person chose. */
export async function allowNotifications() {
  if (!isNative) return false
  try {
    const { LocalNotifications } = await loadNotifications()
    return (await LocalNotifications.requestPermissions()).display === 'granted'
  } catch { return false }
}

export async function scheduleRestAlert(seconds, body) {
  if (!isNative || seconds < 1) return
  try {
    const { LocalNotifications } = await loadNotifications()
    await LocalNotifications.schedule({
      notifications: [{ id: REST_ID, title: 'Rest is over', body, sound: SOUND, schedule: { at: new Date(Date.now() + seconds * 1000) } }],
    })
  } catch { /* not allowed */ }
}

export async function cancelRestAlert() {
  if (!isNative) return
  try {
    const { LocalNotifications } = await loadNotifications()
    await LocalNotifications.cancel({ notifications: [{ id: REST_ID }] })
  } catch { /* none waiting */ }
}

/** One reminder for each upcoming day that still has a workout planned. `time` is "HH:MM". */
export function buildReminders({ schedule, getWorkout, time, now = new Date() }) {
  const [hours, minutes] = time.split(':').map(Number)
  const out = []
  for (let i = 0; i < REMINDER_DAYS; i++) {
    const day = addDays(now, i)
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes)
    if (at <= now) continue
    const key = dateKey(day)
    const planned = (schedule[key] || []).find((e) => e.type === 'workout' && e.status !== 'done')
    const workout = planned && getWorkout(planned.workoutId)
    if (workout) out.push({ id: Number(key.replaceAll('-', '')), title: "Today's workout", body: workout.title, sound: SOUND, schedule: { at } })
  }
  return out
}

let queue = Promise.resolve()
/** Replaces every waiting reminder with `list`. Runs one at a time so quick edits can't leave stale ones behind. */
export function setReminders(list) {
  if (!isNative) return
  queue = queue.then(async () => {
    const { LocalNotifications } = await loadNotifications()
    const old = (await LocalNotifications.getPending()).notifications.filter((n) => n.id !== REST_ID).map(({ id }) => ({ id }))
    if (old.length) await LocalNotifications.cancel({ notifications: old })
    if (list.length) await LocalNotifications.schedule({ notifications: list })
  }).catch(quiet)
}
