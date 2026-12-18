import { createClient } from '@supabase/supabase-js'

// Public client values (safe to ship in the app). Row Level Security keeps each user's data private.
export const SUPABASE_URL = 'https://oqaageepcayqvbvqynxd.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_bODW5BXV2jPfIwkuWmnE1A_idVsT24E'

export const supabase = SUPABASE_URL && SUPABASE_ANON_KEY
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'ironflow:auth' },
  })
  : null

export const cloudEnabled = !!supabase
