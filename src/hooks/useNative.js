import { useEffect } from 'react'
import { useAppData } from './AppData'
import { useLocalStorage, isPlainObject } from './useLocalStorage'
import { allowNotifications, buildReminders, cancelRestAlert, isNative, scheduleRestAlert, setReminders } from '../lib/native'

const DEFAULT_REMINDERS = { on: false, time: '17:00' }
const isReminders = (v) => isPlainObject(v) && typeof v.on === 'boolean' && /^\d\d:\d\d$/.test(v.time)

/** Daily workout reminders, kept in step with the calendar. The setting stays on this device. */
export function useReminders() {
  const { scheduledWorkouts, getWorkout } = useAppData()
  const [reminders, setSetting] = useLocalStorage('reminders', DEFAULT_REMINDERS, isReminders)
  useEffect(() => {
    if (!isNative) return
    setReminders(reminders.on ? buildReminders({ schedule: scheduledWorkouts, getWorkout, time: reminders.time }) : [])
  }, [reminders, scheduledWorkouts, getWorkout])
  return [reminders, setSetting]
}

/** The app is paused in the background, so iOS announces the end of a rest while you're in another app. */
export function useRestAlert(rest, nextUp) {
  const { status, remaining } = rest
  const running = status === 'running'
  useEffect(() => { if (running) allowNotifications() }, [running])
  useEffect(() => {
    if (!isNative || !running) return
    const onChange = () => {
      if (document.visibilityState === 'hidden') scheduleRestAlert(remaining, nextUp)
      else cancelRestAlert()
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [running, remaining, nextUp])
}
