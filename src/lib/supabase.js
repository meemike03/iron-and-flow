import { createClient } from '@supabase/supabase-js'

// Public client values (safe to ship in the app). Row Level Security keeps each user's data private.
export const SUPABASE_URL = 'https://oqaageepcayqvbvqynxd.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_bODW5BXV2jPfIwkuWmnE1A_idVsT24E'

export const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'ironflow:auth', flowType: 'pkce' },
  })
  : null

export const cloudEnabled = !!supabase

/** True when running as an installed home-screen app. */
export const isStandalone = () =>
  window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches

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
