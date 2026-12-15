import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isConfigured, supabase } from '../lib/supabase'

type AuthState =
  | { status: 'loading' }
  | { status: 'unconfigured' }
  | { status: 'signedOut' }
  | { status: 'error'; message: string } // не удалось проверить членство (нет таблицы, сеть)
  | { status: 'denied'; email: string } // вошёл, но его нет в members
  | { status: 'ready'; session: Session; name: string }

const AuthContext = createContext<AuthState>({ status: 'loading' })

export const useAuth = () => useContext(AuthContext)

export const signOut = () => supabase?.auth.signOut()

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(
    isConfigured ? { status: 'loading' } : { status: 'unconfigured' },
  )

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let cancelled = false

    async function resolve(session: Session | null) {
      if (!session) return setState({ status: 'signedOut' })
      const { data, error } = await client
        .from('members')
        .select('name')
        .eq('user_id', session.user.id)
        .maybeSingle()
      if (cancelled) return
      if (error) {
        setState({ status: 'error', message: error.message })
        return
      }
      setState(
        data
          ? { status: 'ready', session, name: data.name }
          : { status: 'denied', email: session.user.email ?? '' },
      )
    }

    client.auth.getSession().then(({ data }) => resolve(data.session))
    const { data: sub } = client.auth.onAuthStateChange((event, session) => {
      // Обновление токена не должно перерисовывать экран.
      if (event === 'TOKEN_REFRESHED') return
      // Вызов Supabase прямо внутри колбэка может зависнуть, откладываем.
      setTimeout(() => resolve(session), 0)
    })
    return () => {
      cancelled = true
      sub.subscription.unsubscribe()
    }
  }, [])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}
