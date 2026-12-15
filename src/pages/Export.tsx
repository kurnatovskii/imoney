import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { baniToCsv, neutralize, toCsv } from '../lib/csv'
import { monthStartInput, toDateInput } from '../lib/date'
import './Money.css'

type Wallet = { id: string; name: string }
type Goal = { id: string; name: string }
type Cat = { id: string; parent_id: string | null; name: string }
type Tx = {
  date: string
  type: string
  amount_bani: number
  note: string | null
  wallet_id: string
  category_id: string | null
  goal_id: string | null
}

const TYPE_LABEL: Record<string, string> = {
  expense: 'Трата',
  income: 'Доход',
  savings_deposit: 'Взнос в накопления',
  savings_purchase: 'Покупка из накоплений',
  adjustment: 'Сверка с банком',
}

const PAGE = 1000

export default function ExportPage() {
  const [wallets, setWallets] = useState<Wallet[]>([])
  const [cats, setCats] = useState<Cat[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [walletId, setWalletId] = useState('all')
  const [from, setFrom] = useState(() => monthStartInput())
  const [to, setTo] = useState(() => toDateInput())
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) return
    let cancelled = false
    Promise.all([
      supabase.from('wallets').select('id, name').order('created_at'),
      supabase.from('categories').select('id, parent_id, name'),
      supabase.from('goals').select('id, name'),
    ]).then(([w, c, g]) => {
      if (cancelled) return
      if (w.error || c.error || g.error) return setError((w.error ?? c.error ?? g.error)!.message)
      setWallets(w.data ?? [])
      setCats(c.data ?? [])
      setGoals(g.data ?? [])
    })
    return () => {
      cancelled = true
    }
  }, [])

  function preset(kind: 'month' | 'year' | 'all') {
    const now = new Date()
    setTo(toDateInput(now))
    setFrom(
      kind === 'month' ? monthStartInput(now) : kind === 'year' ? `${now.getFullYear()}-01-01` : '2000-01-01',
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    const client = supabase
    setError('')
    setMessage('')
    if (from > to) return setError('Дата «с» позже даты «по»')
    setBusy(true)

    // Постранично: API отдаёт не больше 1000 строк за запрос.
    const all: Tx[] = []
    for (let offset = 0; ; offset += PAGE) {
      let q = client
        .from('transactions')
        .select('date, type, amount_bani, note, wallet_id, category_id, goal_id')
        .gte('date', from)
        .lte('date', to)
        .order('date')
        .order('created_at')
        .order('id')
        .range(offset, offset + PAGE - 1)
      if (walletId !== 'all') q = q.eq('wallet_id', walletId)
      const { data, error } = await q
      if (error) {
        setBusy(false)
        return setError(error.message)
      }
      all.push(...(data as Tx[]))
      if (!data || data.length < PAGE) break
    }
    setBusy(false)

    const walletName = new Map(wallets.map((w) => [w.id, w.name]))
    const catMap = new Map(cats.map((c) => [c.id, c]))
    const catLabel = (id: string | null) => {
      const c = id ? catMap.get(id) : undefined
      if (!c) return ''
      const parent = c.parent_id ? catMap.get(c.parent_id) : undefined
      return parent ? `${parent.name} · ${c.name}` : c.name
    }
    const goalName = new Map(goals.map((g) => [g.id, g.name]))
    const isSavings = (t: Tx) => t.type === 'savings_deposit' || t.type === 'savings_purchase'
    const csv = toCsv(
      ['Дата', 'Кошелёк', 'Тип', 'Категория', 'Сумма', 'Заметка'],
      all.map((t) => [
        t.date,
        neutralize(walletName.get(t.wallet_id) ?? ''),
        TYPE_LABEL[t.type] ?? t.type,
        neutralize(
          isSavings(t) ? `Накопления · ${goalName.get(t.goal_id ?? '') ?? 'без цели'}` : catLabel(t.category_id),
        ),
        t.type === 'adjustment' && t.amount_bani > 0 ? `+${baniToCsv(t.amount_bani)}` : baniToCsv(t.amount_bani),
        // Тип «Сверка с банком» уже в колонке «Тип» — в заметке не дублируем.
        neutralize(t.type === 'adjustment' && t.note === 'Сверка с банком' ? '' : (t.note ?? '')),
      ]),
    )

    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `imoney_${from}_${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setMessage(all.length === 0 ? 'За этот период записей нет, файл пустой.' : `Выгружено записей: ${all.length}`)
  }

  return (
    <div className="stack">
      <Link to="/settings" className="back">
        ← Настройки
      </Link>
      <h1>Выгрузка в CSV</h1>
      <form className="card stack" onSubmit={submit}>
        <label className="field">
          <span className="muted">Кошелёк</span>
          <select value={walletId} onChange={(e) => setWalletId(e.target.value)}>
            <option value="all">Все кошельки</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <div className="row">
          <label className="field grow-field">
            <span className="muted">С</span>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </label>
          <label className="field grow-field">
            <span className="muted">По</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} required />
          </label>
        </div>
        <div className="row">
          <button type="button" className="btn ghost" onClick={() => preset('month')}>
            Этот месяц
          </button>
          <button type="button" className="btn ghost" onClick={() => preset('year')}>
            Этот год
          </button>
          <button type="button" className="btn ghost" onClick={() => preset('all')}>
            Всё время
          </button>
        </div>
        {error && (
          <p role="alert" className="login-error">
            {error}
          </p>
        )}
        {message && <p className="muted">{message}</p>}
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Готовим файл…' : 'Скачать CSV'}
        </button>
        <p className="muted small">
          Колонки: дата, кошелёк, тип, категория, сумма в леях, заметка. Файл открывается в Excel и Numbers.
        </p>
      </form>
    </div>
  )
}
