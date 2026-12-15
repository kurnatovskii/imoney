import { useEffect, useState } from 'react'
import { applyMode, getStoredMode, setMode, type ThemeMode } from './theme'

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(getStoredMode)

  // Режим «как в системе» следует за сменой системной темы.
  useEffect(() => {
    if (mode !== 'system') return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyMode('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [mode])

  return {
    mode,
    setMode: (m: ThemeMode) => {
      setMode(m)
      setModeState(m)
    },
  }
}
