import { matchStatusBar } from './native'

// 16 app themes (8 dark, 8 light). Colors here drive the picker swatches; the real styling lives in index.css (html[data-theme]).
export const THEMES = [
  { id: 'obsidian', name: 'Obsidian Slate', bg: '#0F172A', card: '#1E293B', accent: '#10B981', text: '#F1F5F9' },
  { id: 'amoled', name: 'AMOLED Black', bg: '#000000', card: '#111111', accent: '#06B6D4', text: '#FAFAFA' },
  { id: 'navy', name: 'Midnight Navy', bg: '#0B132B', card: '#1C2541', accent: '#38BDF8', text: '#EEF2FF' },
  { id: 'olive', name: 'Tactical Olive', bg: '#141A15', card: '#1F2921', accent: '#F59E0B', text: '#F1F3EC' },
  { id: 'crimson', name: 'Crimson Forge', bg: '#1A0F12', card: '#2A181D', accent: '#EF4444', text: '#FDF2F4' },
  { id: 'volt', name: 'Royal Volt', bg: '#150F24', card: '#231A38', accent: '#A855F7', text: '#F5F3FF' },
  { id: 'lime', name: 'Sprint Lime', bg: '#0D0D0D', card: '#1C1C1C', accent: '#C8FF00', text: '#F5F5F5' },
  { id: 'teal', name: 'Deep Teal', bg: '#042F2E', card: '#0F4F4D', accent: '#2DD4BF', text: '#F0FDFA' },
  { id: 'daylight', name: 'Crisp Daylight', bg: '#F8FAFC', card: '#FFFFFF', accent: '#059669', text: '#0F172A', light: true },
  { id: 'stone', name: 'Warm Stone', bg: '#F4F1EA', card: '#FFFFFF', accent: '#EA580C', text: '#1C1917', light: true },
  { id: 'glacier', name: 'Glacier Ice', bg: '#F0F9FF', card: '#FFFFFF', accent: '#0284C7', text: '#0C4A6E', light: true },
  { id: 'sage', name: 'Sage Flow', bg: '#F2F7F4', card: '#FFFFFF', accent: '#2E7D5B', text: '#143326', light: true },
  { id: 'rose', name: 'Rose Pulse', bg: '#FFF1F2', card: '#FFFFFF', accent: '#E11D48', text: '#4C0519', light: true },
  { id: 'lavender', name: 'Lavender Mist', bg: '#F5F3FF', card: '#FFFFFF', accent: '#7C3AED', text: '#2E1065', light: true },
  { id: 'sunburst', name: 'Sunburst Sand', bg: '#FFFBEB', card: '#FFFFFF', accent: '#D97706', text: '#451A03', light: true },
  { id: 'mono', name: 'Pure Monochrome', bg: '#F4F4F5', card: '#FFFFFF', accent: '#18181B', text: '#09090B', light: true },
]
export const THEME_KEY = 'ironAndFlow_theme'
export const DEFAULT_THEME = 'obsidian'

export function readTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY)
    if (THEMES.some((x) => x.id === t)) return t
    // Carry over the old light/dark setting.
    const p = JSON.parse(localStorage.getItem('ironflow:profile') || '{}')
    return p && p.theme === 'light' ? 'daylight' : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

export function applyTheme(id) {
  const t = THEMES.find((x) => x.id === id) || THEMES[0]
  document.documentElement.dataset.theme = t.id
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg)
  matchStatusBar(t.light)
  try { localStorage.setItem(THEME_KEY, t.id) } catch { /* storage blocked */ }
}
