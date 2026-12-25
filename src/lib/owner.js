// Which account the data on this device belongs to. Unset = a guest who hasn't logged in.
const KEY = 'ironflow:owner'

export function getOwner() {
  try { return localStorage.getItem(KEY) } catch { return null }
}

export function setOwner(id) {
  try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY) } catch { /* storage blocked */ }
}

/** People who were already logged in before owners were tracked: their data belongs to that login. */
export function adoptExistingLogin(authKey) {
  try {
    if (getOwner()) return
    setOwner(JSON.parse(localStorage.getItem(authKey) || 'null')?.user?.id)
  } catch { /* nothing saved */ }
}
