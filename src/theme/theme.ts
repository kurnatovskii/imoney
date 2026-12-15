export type ThemeMode = 'light' | 'dark' | 'system'

const KEY = 'imoney-theme'
const THEME_COLORS = { light: '#f5f6fb', dark: '#0e0f24' } as const

export function getStoredMode(): ThemeMode {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

function systemTheme(): 'light' | 'dark' {
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyMode(mode: ThemeMode): void {
  const theme = mode === 'system' ? systemTheme() : mode
  document.documentElement.dataset.theme = theme
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute('content', THEME_COLORS[theme]))
}

export function setMode(mode: ThemeMode): void {
  if (mode === 'system') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, mode)
  applyMode(mode)
}
