import { useState, type FormEvent } from 'react'
import { signOut, useAuth } from '../auth/AuthProvider'
import { getRemember, setRemember, supabase } from '../lib/supabase'
import './Login.css'

export default function LoginPage() {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [remember, setRememberState] = useState(getRemember)

  if (auth.status === 'unconfigured') {
    return (
      <div className="login">
        <div className="card stack">
          <h1>iMoney</h1>
          <p className="muted">
            Supabase не настроен. Создайте <code>.env.local</code> по образцу{' '}
            <code>.env.example</code> и перезапустите сервер (см.{' '}
            <code>docs/supabase-setup.md</code>).
          </p>
        </div>
      </div>
    )
  }

  if (auth.status === 'error') {
    return (
      <div className="login">
        <div className="card stack">
          <h1>Ошибка проверки доступа</h1>
          <p className="muted">{auth.message}</p>
          <button type="button" className="btn" onClick={() => signOut()}>
            Выйти
          </button>
        </div>
      </div>
    )
  }

  if (auth.status === 'denied') {
    return (
      <div className="login">
        <div className="card stack">
          <h1>Нет доступа</h1>
          <p className="muted">
            Аккаунт {auth.email} не добавлен в участников. Попросите владельца добавить его в
            таблицу members.
          </p>
          <button type="button" className="btn" onClick={() => signOut()}>
            Выйти
          </button>
        </div>
      </div>
    )
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    setRemember(remember) // до входа: от этого зависит, где сохранится сессия
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) setError('Неверная почта или пароль')
  }

  return (
    <div className="login">
      <form className="card stack" onSubmit={onSubmit}>
        <h1>iMoney</h1>
        <label className="field">
          <span className="muted">Почта</span>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="muted">Пароль</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="check muted">
          <input type="checkbox" checked={remember} onChange={(e) => setRememberState(e.target.checked)} />
          Запомнить меня
        </label>
        {error && (
          <p role="alert" className="login-error">
            {error}
          </p>
        )}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Входим…' : 'Войти'}
        </button>
      </form>
    </div>
  )
}
