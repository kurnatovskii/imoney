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
  // Удаление кошелька с записями: сначала показываем, что будет стёрто, и просим ввести название.
  const [pending, setPending] = useState<{ wallet: Wallet; total: number; savings: number } | null>(null)
  const [typed, setTyped] = useState('')
  const [delError, setDelError] = useState('')
  const [delBusy, setDelBusy] = useState(false)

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
    const client = supabase
    if (!confirm(`Удалить кошелёк «${w.name}»?`)) return
    const { error } = await client.from('wallets').delete().eq('id', w.id)
    if (!error) return load()
    if (error.code !== '23503') return alert(error.message)
    // Есть записи: считаем, что будет потеряно, и просим подтвердить отдельно.
    const [all, sav] = await Promise.all([
      client.from('transactions').select('id', { count: 'exact', head: true }).eq('wallet_id', w.id),
      client
        .from('transactions')
        .select('id', { count: 'exact', head: true })
        .eq('wallet_id', w.id)
        .in('type', ['savings_deposit', 'savings_purchase']),
    ])
    setTyped('')
    setDelError('')
    setPending({ wallet: w, total: all.count ?? 0, savings: sav.count ?? 0 })
  }

  async function removeWithRecords() {
    if (!supabase || !pending) return
    if (typed.trim() !== pending.wallet.name) return setDelError('Название введено неверно')
    setDelBusy(true)
    const { error } = await supabase.rpc('delete_wallet_with_records', { p_wallet: pending.wallet.id })
    setDelBusy(false)
    if (error) return setDelError(error.message)
    setPending(null)
    window.dispatchEvent(new Event('imoney:changed'))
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
      {pending && (
        <div className="card stack danger-zone" role="alertdialog" aria-label="Удаление кошелька с записями">
          <strong>Удалить «{pending.wallet.name}» вместе с записями?</strong>
          <p className="small">
            Будет стёрто записей: {pending.total}. Это необратимо: изменятся остатки, отчёты и бюджеты.
            {pending.savings > 0 && (
              <> Среди них взносы и покупки из накоплений ({pending.savings}): накопленные суммы в целях уменьшатся.</>
            )}
          </p>
          <p className="muted small">Перед удалением можно сделать выгрузку в CSV: Настройки → Выгрузка в CSV.</p>
          <label className="field">
            <span className="muted">Для подтверждения введите название кошелька</span>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus />
          </label>
          {delError && <p role="alert" className="login-error">{delError}</p>}
          <div className="row">
            <button
              className="btn danger-fill"
              onClick={removeWithRecords}
              disabled={delBusy || typed.trim() !== pending.wallet.name}
            >
              Удалить навсегда
            </button>
            <button className="btn ghost" onClick={() => setPending(null)}>Отмена</button>
          </div>
        </div>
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
