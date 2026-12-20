// 8 app themes. Colors here drive the picker swatches; the real styling lives in index.css (html[data-theme]).
export const THEMES = [
  { id: 'obsidian', name: 'Obsidian Slate', bg: '#0F172A', card: '#1E293B', accent: '#10B981', text: '#F1F5F9' },
  { id: 'amoled', name: 'AMOLED Black', bg: '#000000', card: '#111111', accent: '#06B6D4', text: '#FAFAFA' },
  { id: 'navy', name: 'Midnight Navy', bg: '#0B132B', card: '#1C2541', accent: '#38BDF8', text: '#EEF2FF' },
  { id: 'olive', name: 'Tactical Olive', bg: '#141A15', card: '#1F2921', accent: '#F59E0B', text: '#F1F3EC' },
  { id: 'crimson', name: 'Crimson Forge', bg: '#1A0F12', card: '#2A181D', accent: '#EF4444', text: '#FDF2F4' },
  { id: 'volt', name: 'Royal Volt', bg: '#150F24', card: '#231A38', accent: '#A855F7', text: '#F5F3FF' },
  { id: 'daylight', name: 'Crisp Daylight', bg: '#F8FAFC', card: '#FFFFFF', accent: '#059669', text: '#0F172A', light: true },
  { id: 'stone', name: 'Warm Stone', bg: '#F4F1EA', card: '#FFFFFF', accent: '#EA580C', text: '#1C1917', light: true },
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
  try { localStorage.setItem(THEME_KEY, t.id) } catch { /* storage blocked */ }
}
