import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isConfigured = Boolean(url && anonKey)

// «Запомнить меня»: включено — сессия в localStorage (живёт, пока вы сами не выйдете),
// выключено — в sessionStorage (до закрытия вкладки или приложения).
const REMEMBER_KEY = 'imoney-remember'
export const getRemember = () => localStorage.getItem(REMEMBER_KEY) !== '0'
export const setRemember = (on: boolean) => localStorage.setItem(REMEMBER_KEY, on ? '1' : '0')

const sessionStore = {
  getItem: (k: string) => localStorage.getItem(k) ?? sessionStorage.getItem(k),
  setItem: (k: string, v: string) => {
    const [use, other] = getRemember() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
    other.removeItem(k)
    use.setItem(k, v)
  },
  removeItem: (k: string) => {
    localStorage.removeItem(k)
    sessionStorage.removeItem(k)
  },
}

// Сессия обновляется сама, пока она сохранена.
export const supabase = isConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        storage: sessionStore,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null
