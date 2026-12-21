import { useCallback, useEffect, useState } from 'react'

const PREFIX = 'ironflow:'

// Safely read a value, falling back when storage is missing, corrupt, or the wrong shape.
// Keys starting with "=" are stored as-is (no "ironflow:" prefix).
const fullKey = (key) => (key.startsWith('=') ? key.slice(1) : PREFIX + key)

export function readStorage(key, fallback, validate) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback
    const raw = window.localStorage.getItem(fullKey(key))
    if (raw == null) return fallback
    const parsed = JSON.parse(raw)
    if (validate && !validate(parsed)) return fallback
    return parsed
  } catch {
    return fallback
  }
}

export function writeStorage(key, value) {
  try {
    window.localStorage.setItem(fullKey(key), JSON.stringify(value))
  } catch {
    // Storage full or blocked (e.g. private mode). The app keeps working in memory.
  }
}

/**
 * useState that persists to localStorage under "ironflow:<key>".
 * `validate` guards against old/corrupt data so a fresh or broken browser session still loads.
 */
export function useLocalStorage(key, fallback, validate) {
  const [value, setValue] = useState(() => readStorage(key, fallback, validate))

  useEffect(() => {
    writeStorage(key, value)
  }, [key, value])

  // Keep multiple tabs in sync.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === fullKey(key)) setValue(readStorage(key, fallback, validate))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const reset = useCallback(() => setValue(fallback), [fallback])
  return [value, setValue, reset]
}

export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
export const isArray = Array.isArray
