import { Link } from 'react-router-dom'
import { signOut, useAuth } from '../auth/AuthProvider'
import { useTheme } from '../theme/useTheme'
import type { ThemeMode } from '../theme/theme'

const MODES: [ThemeMode, string][] = [
  ['light', 'Светлая'],
  ['dark', 'Тёмная'],
  ['system', 'Как в системе'],
]

export default function SettingsPage() {
  const { mode, setMode } = useTheme()
  const auth = useAuth()

  function onSignOut() {
    // Подтверждение, чтобы не выйти случайно: пароль придётся вводить заново.
    if (confirm('Выйти из аккаунта? Пароль понадобится при следующем входе.')) signOut()
  }

  return (
    <div className="stack">
      <h1>Настройки</h1>
      <section className="card stack" aria-labelledby="money-h">
        <h2 id="money-h">Деньги</h2>
        <Link to="/settings/wallets" className="settings-link">
          Кошельки
        </Link>
        <Link to="/settings/categories" className="settings-link">
          Категории и иконки
        </Link>
      </section>
      <section className="card stack" aria-labelledby="data-h">
        <h2 id="data-h">Данные</h2>
        <Link to="/settings/export" className="settings-link">
          Выгрузка в CSV
        </Link>
      </section>
      <section className="card stack" aria-labelledby="theme-h">
        <h2 id="theme-h">Вид</h2>
        <div className="segmented" role="radiogroup" aria-label="Тема">
          {MODES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              className={mode === value ? 'on' : ''}
              onClick={() => setMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      {auth.status === 'ready' && (
        <section className="card stack" aria-labelledby="acc-h">
          <h2 id="acc-h">Аккаунт</h2>
          <p className="muted">{auth.name}</p>
          <button type="button" className="btn secondary" onClick={onSignOut}>
            Выйти
          </button>
        </section>
      )}
    </div>
  )
}
