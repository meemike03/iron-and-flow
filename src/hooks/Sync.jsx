import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase, cloudEnabled, SUPABASE_URL, SUPABASE_ANON_KEY, isStandalone, requestPasswordReset, takeHandoff } from '../lib/supabase'

import { mergeForUser } from '../lib/merge'
import { getOwner, setOwner } from '../lib/owner'
import { EMPTY_SNAPSHOT, useAppData } from './AppData'
import { WEB_URL, isNative } from '../lib/native'

// Links in emails open in a browser, so the App Store app points them at the website.
const APP_URL = isNative ? WEB_URL : window.location.origin + window.location.pathname

const SyncContext = createContext(null)
const HANDOFF_KEY = 'ironflow:handoff'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

export function SyncProvider({ children }) {
  const { snapshot, applySnapshot, resetAll } = useAppData()
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(cloudEnabled ? 'idle' : 'off') // off | idle | syncing | error
  const [lastSynced, setLastSynced] = useState(null)
  const [error, setError] = useState(null)
  const snapRef = useRef(snapshot)
  const busy = useRef(false)
  const again = useRef(false)
  const ready = useRef(false)
  const timer = useRef(null)
  const leaving = useRef(false) // logging out or deleting the account: no more syncing

  useEffect(() => { snapRef.current = snapshot }, [snapshot])

  // Pull the cloud copy, merge it with this device, write the result back. Resolves to true once both match.
  const syncNow = useCallback(async () => {
    if (!supabase || !user || leaving.current) return false
    if (busy.current) { again.current = true; return false }
    busy.current = true
    setStatus('syncing')
    try {
      const { data: row, error: readErr } = await supabase.from('user_data').select('data').eq('user_id', user.id).maybeSingle()
      if (readErr) throw readErr
      const local = snapRef.current
      const merged = mergeForUser({ local, remote: row?.data, owner: getOwner(), userId: user.id, empty: EMPTY_SNAPSHOT })
      if (!same(merged, local)) applySnapshot(merged)
      setOwner(user.id)
      if (!row || !same(merged, row.data)) {
        const { error: writeErr } = await supabase.from('user_data').upsert({ user_id: user.id, data: merged, updated_at: new Date().toISOString() })
        if (writeErr) throw writeErr
      }
      ready.current = true
      setLastSynced(new Date())
      setError(null)
      setStatus('idle')
      return true
    } catch (e) {
      setError(navigator.onLine === false ? 'You\'re offline. Changes will sync when you reconnect.' : e.message || 'Sync failed')
      setStatus('error')
      return false
    } finally {
      busy.current = false
      if (again.current) { again.current = false; setTimeout(() => syncNow(), 300) }
    }
  }, [user, applySnapshot])

  // Auth session
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => setUser(session?.user ?? null))
    return () => sub.subscription.unsubscribe()
  }, [])

  // First sync after signing in.
  useEffect(() => {
    ready.current = false
    if (user) syncNow()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // Push local changes shortly after they happen.
  useEffect(() => {
    if (!user || !ready.current) return
    clearTimeout(timer.current)
    timer.current = setTimeout(() => syncNow(), 1500)
    return () => clearTimeout(timer.current)
  }, [snapshot, user, syncNow])

  // Pick up changes from the other device when the app comes back to the front or reconnects.
  useEffect(() => {
    if (!user) return
    const onWake = () => { if (document.visibilityState === 'visible') syncNow() }
    document.addEventListener('visibilitychange', onWake)
    window.addEventListener('online', onWake)
    return () => {
      document.removeEventListener('visibilitychange', onWake)
      window.removeEventListener('online', onWake)
    }
  }, [user, syncNow])

  const signUp = useCallback(async (email, password) => {
    const { data, error: e } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: APP_URL } })
    if (e) return { error: e.message }
    if (!data.session) return { confirm: true }
    return {}
  }, [])

  const signIn = useCallback(async (email, password) => {
    const { error: e } = await supabase.auth.signInWithPassword({ email, password })
    if (e) return { error: e.message === 'Email not confirmed' ? 'Confirm your email first. Check your inbox for the link.' : e.message }
    return {}
  }, [])

  const resetPassword = useCallback(async (email) => {
    const res = await requestPasswordReset(email, APP_URL)
    // Supabase's built-in mailer only writes to the project's own team, so be straight about it.
    if (/not authorized|rate limit/i.test(res.error || '')) return { error: "We couldn't send the email right now. Please try again later, or use Send feedback in Settings and we'll help." }
    return res
  }, [])

  // Which social logins are switched on in Supabase (so we never show a dead button).
  const [providers, setProviders] = useState({})
  useEffect(() => {
    // The App Store app is email only: Apple wants a private login option next to any social login.
    if (!supabase || isNative) return
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then((r) => r.json())
      .then((s) => setProviders(s.external || {}))
      .catch(() => {})
  }, [])

  const signInWith = useCallback(async (provider) => {
    let redirectTo = APP_URL
    if (isStandalone()) {
      const nonce = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('')
      localStorage.setItem(HANDOFF_KEY, JSON.stringify({ nonce, at: Date.now() }))
      redirectTo = `${APP_URL}?handoff=${nonce}`
    }
    const { error: e } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } })
    return e ? { error: e.message } : {}
  }, [])

  // Finish a Google sign-in that completed in the Safari sheet (installed iPhone app).
  useEffect(() => {
    if (!supabase || user) return
    let stop = false
    const check = async () => {
      let pending
      try { pending = JSON.parse(localStorage.getItem(HANDOFF_KEY) || 'null') } catch { pending = null }
      if (!pending) return
      if (Date.now() - pending.at > 10 * 60 * 1000) { localStorage.removeItem(HANDOFF_KEY); return }
      const code = await takeHandoff(pending.nonce)
      if (stop || !code) return
      localStorage.removeItem(HANDOFF_KEY)
      await supabase.auth.exchangeCodeForSession(code)
    }
    check()
    const id = setInterval(check, 2000)
    const onVis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVis)
    return () => { stop = true; clearInterval(id); document.removeEventListener('visibilitychange', onVis) }
  }, [user])
  useEffect(() => {
    if (!user) return
    localStorage.removeItem(HANDOFF_KEY)
    if (/[?&](handoff|code)=/.test(window.location.search)) window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  }, [user])

  // Stops syncing, runs `end`, then empties this device so the next person here starts clean.
  const leave = useCallback(async (end) => {
    leaving.current = true
    clearTimeout(timer.current)
    while (busy.current) await wait(100)
    const e = await end()
    if (!e) {
      setUser(null)
      setLastSynced(null)
      setError(null)
      setStatus('idle')
      resetAll()
    }
    leaving.current = false
    return e ? { error: e.message || 'Something went wrong. Try again.' } : {}
  }, [resetAll])

  // Logging out clears this device, so save to the cloud first. `force` skips that when saving keeps failing.
  const signOut = useCallback(async ({ force = false } = {}) => {
    if (!force) {
      while (busy.current) await wait(100)
      if (!(await syncNow())) return { unsaved: true }
    }
    return leave(async () => (await supabase.auth.signOut({ scope: 'local' })).error)
  }, [syncNow, leave])

  const deleteAccount = useCallback(() => leave(async () => {
    const { error: e } = await supabase.rpc('delete_my_account')
    if (e) return { message: "We couldn't delete your account, and nothing was removed. Check your connection and try again." }
    await supabase.auth.signOut({ scope: 'local' }) // the account is gone, so only the saved login is left to clear
    return null
  }), [leave])

  const value = { enabled: cloudEnabled, user, status, lastSynced, error, syncNow, signUp, signIn, signOut, deleteAccount, resetPassword, providers, signInWith }
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSync = () => useContext(SyncContext)
