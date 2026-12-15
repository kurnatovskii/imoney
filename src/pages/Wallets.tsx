import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { baniToInput, formatMdl, parseMdl } from '../lib/money'
import './Money.css'

type Wallet = { id: string; name: string; opening_balance_bani: number; monthly_limit_bani: number | null }

function WalletForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Wallet
  onSave: (name: string, openingBani: number, limitBani: number | null) => Promise<string | null>
  onCancel: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [balance, setBalance] = useState(initial ? baniToInput(initial.opening_balance_bani) : '')
  const [limit, setLimit] = useState(
    initial?.monthly_limit_bani != null ? baniToInput(initial.monthly_limit_bani) : '',
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('Введите название')
    const bani = balance.trim() === '' ? 0 : parseMdl(balance)
    if (bani === null) return setError('Сумма: число, до двух знаков после запятой')
    const limitBani = limit.trim() === '' ? null : parseMdl(limit)
    if (limit.trim() !== '' && (limitBani === null || limitBani < 0)) {
      return setError('Лимит: число не меньше нуля или пусто')
    }
    setBusy(true)
    const err = await onSave(trimmed, bani, limitBani)
    setBusy(false)
    if (err) setError(err)
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <label className="field">
        <span className="muted">Название</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      <label className="field">
        <span className="muted">Стартовый остаток, лей</span>
        <input
          inputMode="decimal"
          placeholder="0"
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
        />
      </label>
      <label className="field">
        <span className="muted">Лимит трат на месяц, лей (необязательно)</span>
        <input
          inputMode="decimal"
          placeholder="без лимита"
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="login-error">
          {error}
        </p>
      )}
      <div className="row">
        <button className="btn" type="submit" disabled={busy}>
          Сохранить
        </button>
        <button className="btn ghost" type="button" onClick={onCancel}>
          Отмена
        </button>
      </div>
    </form>
  )
}

export default function WalletsPage() {
  const [wallets, setWallets] = useState<Wallet[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [editing, setEditing] = useState<string | 'new' | null>(null)

  const load = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('wallets')
      .select('id, name, opening_balance_bani, monthly_limit_bani')
      .order('created_at')
    if (error) setLoadError(error.message)
    else setWallets(data)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function save(
    id: string | null,
    name: string,
    bani: number,
    limit: number | null,
  ): Promise<string | null> {
    if (!supabase) return 'Нет подключения'
    const row = { name, opening_balance_bani: bani, monthly_limit_bani: limit }
    const { error } = id
      ? await supabase.from('wallets').update(row).eq('id', id)
      : await supabase.from('wallets').insert(row)
    if (error) return error.message
    setEditing(null)
    await load()
    return null
  }

  async function remove(w: Wallet) {
    if (!supabase) return
    if (!confirm(`Удалить кошелёк «${w.name}»?`)) return
    const { error } = await supabase.from('wallets').delete().eq('id', w.id)
    if (error) {
      alert(
        error.code === '23503'
          ? 'В этом кошельке уже есть записи, удалить его нельзя.'
          : error.message,
      )
      return
    }
    await load()
  }

  return (
    <div className="stack">
      <Link to="/settings" className="back">
        ← Настройки
      </Link>
      <h1>Кошельки</h1>
      {loadError && <p className="login-error">{loadError}</p>}
      {wallets?.length === 0 && editing !== 'new' && (
        <p className="muted">Кошельков пока нет. Добавьте первый.</p>
      )}
      {wallets?.map((w) =>
        editing === w.id ? (
          <WalletForm
            key={w.id}
            initial={w}
            onSave={(n, b, l) => save(w.id, n, b, l)}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <div key={w.id} className="card list-row">
            <div>
              <strong>{w.name}</strong>
              <div className="muted">Стартовый остаток: {formatMdl(w.opening_balance_bani)}</div>
              {w.monthly_limit_bani != null && (
                <div className="muted">Лимит месяца: {formatMdl(w.monthly_limit_bani)}</div>
              )}
            </div>
            <div className="row">
              <button className="btn ghost" onClick={() => setEditing(w.id)}>
                Изменить
              </button>
              <button className="btn ghost danger" onClick={() => remove(w)}>
                Удалить
              </button>
            </div>
          </div>
        ),
      )}
      {editing === 'new' ? (
        <WalletForm onSave={(n, b, l) => save(null, n, b, l)} onCancel={() => setEditing(null)} />
      ) : (
        <button className="btn" onClick={() => setEditing('new')}>
          + Кошелёк
        </button>
      )}
    </div>
  )
}
