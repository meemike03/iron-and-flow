import { createClient } from '@supabase/supabase-js'
import { adoptExistingLogin } from './owner'
import { isNative } from './native'

// Public client values (safe to ship in the app). Row Level Security keeps each user's data private.
export const SUPABASE_URL = 'https://oqaageepcayqvbvqynxd.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_bODW5BXV2jPfIwkuWmnE1A_idVsT24E'

const AUTH_KEY = 'ironflow:auth'
adoptExistingLogin(AUTH_KEY)

export const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_KEY, flowType: 'pkce' },
  })
  : null

export const cloudEnabled = !!supabase

// Password reset uses its own client. The app's normal (PKCE) links only work in the browser that asked for them,
// but a reset email asked for in the installed iPhone app opens in Safari, so these links carry their own session.
const recoveryClient = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'implicit', storageKey: 'ironflow:recovery' },
})

export async function requestPasswordReset(email, redirectTo) {
  const { error } = await recoveryClient().auth.resetPasswordForEmail(email, { redirectTo })
  return error ? { error: error.message } : {}
}

export async function setNewPassword(tokens, password) {
  const { auth } = recoveryClient()
  const { error: linkError } = await auth.setSession(tokens)
  if (linkError) return { error: 'This link has expired. Ask for a new one from the Log in screen.' }
  const { error } = await auth.updateUser({ password })
  if (error) return { error: error.message }
  await auth.signOut({ scope: 'local' })
  return {}
}

/** True when running as an installed home-screen app. */
export const isStandalone = () =>
  isNative || window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches

// iPhone home-screen apps finish Google sign-in in a Safari sheet that can't pass the session back.
// The sheet drops the one-time code here, and the app picks it up and finishes sign-in itself.
// The code is useless without the secret verifier that only the app holds.
const rpc = (fn, body) => fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
  method: 'POST',
  headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})
export const putHandoff = (nonce, code) => rpc('put_handoff', { p_nonce: nonce, p_code: code }).then((r) => r.ok)
export const takeHandoff = (nonce) => rpc('take_handoff', { p_nonce: nonce }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
