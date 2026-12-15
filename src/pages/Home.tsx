import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { CategoryIcon } from '../lib/icons'
import { baniToInput, formatMdl, parseMdl, progressPct } from '../lib/money'
import { monthStartInput, toDateInput } from '../lib/date'
import { useToast } from '../components/Toast'
import './Home.css'

type Wallet = { id: string; name: string; monthly_limit_bani: number | null }
type Summary = { wallet_id: string; balance_bani: number; spent_month_bani: number; saved_bani: number }
type Tx = {
  id: string
  wallet_id: string
  type: string
  amount_bani: number
  date: string
  note: string | null
  category: { name: string; icon: string } | null
  goal: { name: string; icon: string } | null
}

type Goal = { id: string; name: string; target_bani: number | null; is_cushion: boolean; icon: string; closed_at: string | null }

const HOME_VIEW = 'imoney-home-view'
const TYPE_LABEL: Record<string, string> = {
  expense: 'Трата',
  income: 'Доход',
  savings_deposit: 'Взнос в накопления',
  savings_purchase: 'Покупка из накоплений',
  adjustment: 'Сверка с банком',
}

/** Иконка и заголовок записи: у взносов и покупок из накоплений берутся из цели, у сверки — банк. */
function txLook(t: Tx): { icon: string; title: string } {
  if (t.goal && (t.type === 'savings_deposit' || t.type === 'savings_purchase')) {
    const prefix = t.type === 'savings_deposit' ? 'Взнос' : 'Куплено'
    return { icon: t.goal.icon, title: `${prefix} · ${t.goal.name}` }
  }
  if (t.type === 'adjustment') return { icon: 'IconBuildingBank', title: TYPE_LABEL.adjustment }
  return { icon: t.category?.icon ?? 'IconCircle', title: t.category?.name ?? TYPE_LABEL[t.type] ?? t.type }
}

const signed = (bani: number) => (bani > 0 ? `+${formatMdl(bani)}` : formatMdl(bani))

function txAmount(t: Tx): { text: string; cls: string } {
  switch (t.type) {
    case 'income':
      return { text: `+${formatMdl(t.amount_bani)}`, cls: 'plus' }
    case 'expense':
    case 'savings_deposit':
      return { text: `−${formatMdl(t.amount_bani)}`, cls: '' }
    case 'adjustment':
      return { text: signed(t.amount_bani), cls: t.amount_bani > 0 ? 'plus' : '' }
    default:
      return { text: formatMdl(t.amount_bani), cls: 'muted' }
  }
}

export default function HomePage() {
  const toast = useToast()
  const [wallets, setWallets] = useState<Wallet[] | null>(null)
  const [summary, setSummary] = useState<Record<string, Summary>>({})
  const [recent, setRecent] = useState<Tx[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [goalSaved, setGoalSaved] = useState<Record<string, number>>({})
  const [view, setView] = useState<string>(() => localStorage.getItem(HOME_VIEW) ?? 'all')
  const [error, setError] = useState('')
  const [editLimit, setEditLimit] = useState(false)
  const [limitText, setLimitText] = useState('')
  const [reconcile, setReconcile] = useState(false)
  const [realText, setRealText] = useState('')
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    if (!supabase) return
    const [w, s, t, g, gs] = await Promise.all([
      supabase.from('wallets').select('id, name, monthly_limit_bani').order('created_at'),
      supabase.rpc('wallet_summary', { month_start: monthStartInput() }),
      supabase
        .from('transactions')
        .select('id, wallet_id, type, amount_bani, date, note, category:categories(name, icon), goal:goals(name, icon)')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(40),
      supabase.from('goals').select('id, name, target_bani, is_cushion, icon, closed_at'),
      supabase.rpc('goal_summary'),
    ])
    const err = w.error ?? s.error ?? t.error ?? g.error ?? gs.error
    if (err) return setError(err.message)
    setError('')
    setGoals(g.data ?? [])
    setGoalSaved(
      Object.fromEntries((gs.data as { goal_id: string; saved_bani: number }[]).map((x) => [x.goal_id, x.saved_bani])),
    )
    setWallets(w.data)
    setSummary(Object.fromEntries((s.data as Summary[]).map((x) => [x.wallet_id, x])))
    setRecent(t.data as unknown as Tx[])
  }, [])

  useEffect(() => {
    void load()
    const onChanged = () => void load()
    window.addEventListener('imoney:changed', onChanged)
    return () => window.removeEventListener('imoney:changed', onChanged)
  }, [load])

  // Если сохранённого кошелька больше нет, показываем «Всё».
  const wallet = wallets?.find((w) => w.id === view)
  const isAll = !wallet
  function selectView(v: string) {
    setView(v)
    localStorage.setItem(HOME_VIEW, v)
    setEditLimit(false)
    setReconcile(false)
    setFormError('')
  }

  const sums = Object.values(summary)
  const onAccounts = sums.reduce((a, s) => a + s.balance_bani, 0)
  const saved = sums.reduce((a, s) => a + s.saved_bani, 0)
  const cur = wallet ? summary[wallet.id] : undefined
  const walletName = (id: string) => wallets?.find((w) => w.id === id)?.name ?? ''
  const list = (wallet ? recent.filter((t) => t.wallet_id === wallet.id) : recent).slice(0, 5)

  // Карточка внизу общая для всех кошельков: цель, ближайшая к завершению, иначе подушка.
  const activeGoals = goals.filter((g) => !g.is_cushion && !g.closed_at && g.target_bani)
  const topGoal = [...activeGoals].sort(
    (a, b) =>
      progressPct(goalSaved[b.id] ?? 0, b.target_bani) - progressPct(goalSaved[a.id] ?? 0, a.target_bani),
  )[0]
  const cushionGoal = goals.find((g) => g.is_cushion)

  async function saveLimit(e: FormEvent) {
    e.preventDefault()
    if (!wallet || !supabase) return
    const bani = limitText.trim() === '' ? null : parseMdl(limitText)
    if (bani !== null && bani < 0) return setFormError('Лимит не может быть отрицательным')
    if (limitText.trim() !== '' && bani === null) return setFormError('Введите сумму, например 5000')
    const { error } = await supabase.from('wallets').update({ monthly_limit_bani: bani }).eq('id', wallet.id)
    if (error) return setFormError(error.message)
    setEditLimit(false)
    setFormError('')
    await load()
  }

  async function saveReconcile(e: FormEvent) {
    e.preventDefault()
    if (!wallet || !cur || !supabase) return
    const client = supabase
    const real = parseMdl(realText)
    if (real === null) return setFormError('Введите сумму, например 1234,50')
    const diff = real - cur.balance_bani
    if (diff === 0) {
      setReconcile(false)
      return toast({ message: 'Остаток совпадает с банком' })
    }
    const { data, error } = await client
      .from('transactions')
      .insert({
        wallet_id: wallet.id,
        type: 'adjustment',
        amount_bani: diff,
        date: toDateInput(),
        note: 'Сверка с банком',
      })
      .select('id')
      .single()
    if (error) return setFormError(error.message)
    const id = data.id
    setReconcile(false)
    setFormError('')
    await load()
    toast({
      message: `Остаток исправлен: ${signed(diff)}`,
      actionLabel: 'Отменить',
      onAction: async () => {
        await client.from('transactions').delete().eq('id', id)
        window.dispatchEvent(new Event('imoney:changed'))
      },
    })
  }

  // Полоска лимита: индиго в норме, янтарь от 80%, красный при перерасходе.
  function limitBlock(w: Wallet, s: Summary) {
    const limit = w.monthly_limit_bani
    if (editLimit) {
      return (
        <form className="stack" onSubmit={saveLimit}>
          <label className="field">
            <span className="muted">Лимит на месяц, лей (пусто — без лимита)</span>
            <input inputMode="decimal" value={limitText} onChange={(e) => setLimitText(e.target.value)} autoFocus />
          </label>
          {formError && <p role="alert" className="login-error">{formError}</p>}
          <div className="row">
            <button className="btn" type="submit">Сохранить</button>
            <button className="btn ghost" type="button" onClick={() => setEditLimit(false)}>Отмена</button>
          </div>
        </form>
      )
    }
    const open = () => {
      setLimitText(limit == null ? '' : baniToInput(limit))
      setEditLimit(true)
      setFormError('')
    }
    if (limit == null) {
      return (
        <button type="button" className="limit" onClick={open}>
          <span className="muted">Потрачено в этом месяце</span>
          <strong>{formatMdl(s.spent_month_bani)}</strong>
          <span className="muted small">Нажмите, чтобы задать лимит месяца</span>
        </button>
      )
    }
    const left = limit - s.spent_month_bani
    const pct = limit === 0 ? 100 : Math.min(100, (s.spent_month_bani / limit) * 100)
    const tone = left < 0 ? 'danger' : pct >= 80 ? 'warning' : 'ok'
    return (
      <button type="button" className="limit" onClick={open}>
        <span className="muted">{left < 0 ? 'Перерасход' : 'Можно ещё потратить'}</span>
        <strong className={tone === 'danger' ? 'over' : ''}>{formatMdl(Math.abs(left))}</strong>
        <span className={`bar ${tone}`} aria-hidden>
          <span style={{ width: `${pct}%` }} />
        </span>
        <span className="muted small">
          Потрачено {formatMdl(s.spent_month_bani)} из {formatMdl(limit)}
        </span>
      </button>
    )
  }

  return (
    <div className="stack home">
      <h1>Главная</h1>
      {error && <p role="alert" className="login-error">{error}</p>}

      {wallets && wallets.length === 0 && (
        <div className="card muted">Сначала добавьте кошельки: Настройки → Деньги → Кошельки.</div>
      )}

      {wallets && wallets.length > 0 && (
        <div className="segmented scroll" role="radiogroup" aria-label="Кошелёк">
          {wallets.map((w) => (
            <button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={view === w.id}
              className={view === w.id ? 'on' : ''}
              onClick={() => selectView(w.id)}
            >
              {w.name}
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={isAll}
            className={isAll ? 'on' : ''}
            onClick={() => selectView('all')}
          >
            Всё
          </button>
        </div>
      )}

      {wallets && wallets.length > 0 && isAll && (
        <>
          <div className="card stack">
            <div className="kv"><span className="muted">На счетах</span><strong>{formatMdl(onAccounts)}</strong></div>
            <div className="kv"><span className="muted">Накоплено</span><strong>{formatMdl(saved)}</strong></div>
            <div className="kv total"><span>Всего</span><strong>{formatMdl(onAccounts + saved)}</strong></div>
          </div>
          <div className="card stack">
            {wallets.map((w) => (
              <button key={w.id} type="button" className="kv linklike" onClick={() => selectView(w.id)}>
                <span>{w.name}</span>
                <strong>{formatMdl(summary[w.id]?.balance_bani ?? 0)}</strong>
              </button>
            ))}
          </div>
        </>
      )}

      {wallet && cur && (
        <>
          <div className="card stack">
            <span className="muted">Остаток · {wallet.name}</span>
            <div className="balance">{formatMdl(cur.balance_bani)}</div>
            {reconcile ? (
              <form className="stack" onSubmit={saveReconcile}>
                <label className="field">
                  <span className="muted">Сколько сейчас на счёте в банке, лей</span>
                  <input
                    inputMode="decimal"
                    value={realText}
                    onChange={(e) => setRealText(e.target.value)}
                    autoFocus
                  />
                </label>
                {formError && <p role="alert" className="login-error">{formError}</p>}
                <div className="row">
                  <button className="btn" type="submit">Сверить</button>
                  <button className="btn ghost" type="button" onClick={() => setReconcile(false)}>Отмена</button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setRealText(baniToInput(cur.balance_bani))
                  setReconcile(true)
                  setEditLimit(false)
                  setFormError('')
                }}
              >
                Сверить с банком
              </button>
            )}
          </div>
          <div className="card">{limitBlock(wallet, cur)}</div>
        </>
      )}

      {wallets && wallets.length > 0 && (
        <section className="stack" aria-label="Последние записи">
          <h2>Последние записи</h2>
          {list.length === 0 && <p className="muted">Записей пока нет. Нажмите «+ Добавить».</p>}
          {list.map((t) => {
            const a = txAmount(t)
            const look = txLook(t)
            return (
              <div key={t.id} className="card tx">
                <CategoryIcon name={look.icon} size={22} />
                <div className="tx-main">
                  <div>{look.title}</div>
                  <div className="muted small">
                    {t.date}
                    {isAll && ` · ${walletName(t.wallet_id)}`}
                    {t.note ? ` · ${t.note}` : ''}
                  </div>
                </div>
                <strong className={a.cls}>{a.text}</strong>
              </div>
            )
          })}
        </section>
      )}

      {wallets && wallets.length > 0 && (topGoal || cushionGoal) && (
        <Link to="/wishes" className="card goal-card">
          {topGoal ? (
            <>
              <div className="kv">
                <span className="goal-title">
                  <CategoryIcon name={topGoal.icon} size={22} />
                  <strong>{topGoal.name}</strong>
                </span>
                <span className="muted">{Math.round(progressPct(goalSaved[topGoal.id] ?? 0, topGoal.target_bani))}%</span>
              </div>
              <span className="bar ok" aria-hidden>
                <span style={{ width: `${progressPct(goalSaved[topGoal.id] ?? 0, topGoal.target_bani)}%` }} />
              </span>
              <span className="muted small">
                {formatMdl(goalSaved[topGoal.id] ?? 0)} из {formatMdl(topGoal.target_bani ?? 0)}
              </span>
            </>
          ) : (
            <div className="kv">
              <span className="goal-title">
                <CategoryIcon name={cushionGoal?.icon ?? ''} size={22} />
                <strong>{cushionGoal?.name}</strong>
              </span>
              <span>{formatMdl(goalSaved[cushionGoal!.id] ?? 0)}</span>
            </div>
          )}
        </Link>
      )}
    </div>
  )
}
