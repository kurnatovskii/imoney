import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CategoryIcon } from '../lib/icons'
import { formatMdl } from '../lib/money'
import {
  MONTH_NAMES,
  addMonths,
  breakdown,
  deltaPct,
  monthlySpent,
  summarize,
  yearKeys,
  ymFromDate,
  ymKey,
  type Cat,
  type Row,
  type Slice,
  type YM,
} from '../lib/report'
import Donut, { chartColor } from '../components/Donut'
import BarsChart from '../components/BarsChart'
import './Reports.css'

type Wallet = { id: string; name: string }
type Purchase = { id: string; date: string; amount_bani: number; note: string | null }

const SHORT = ['Я', 'Ф', 'М', 'А', 'М', 'И', 'И', 'А', 'С', 'О', 'Н', 'Д']

function CategoryList({ slices, expandable, bars }: { slices: Slice[]; expandable: boolean; bars: boolean }) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const sum = slices.reduce((a, s) => a + s.total, 0)
  const max = Math.max(...slices.map((s) => s.total), 1)
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  return (
    <div className="cat-list">
      {slices.map((s, i) => (
        <div key={s.id}>
          <button
            type="button"
            className="cat-line"
            disabled={!expandable || s.children.length === 0}
            aria-expanded={expandable && s.children.length > 0 ? open.has(s.id) : undefined}
            onClick={() => toggle(s.id)}
          >
            <span className="dot" style={{ background: chartColor(i) }} aria-hidden />
            <CategoryIcon name={s.icon} size={18} />
            <span className="grow">{s.name}</span>
            <span className="muted small">{Math.round((s.total / sum) * 100)}%</span>
            <strong>{formatMdl(s.total)}</strong>
          </button>
          {bars && (
            <span className="hbar" aria-hidden>
              <span style={{ width: `${(s.total / max) * 100}%`, background: chartColor(i) }} />
            </span>
          )}
          {expandable &&
            open.has(s.id) &&
            s.children.map((c) => (
              <div key={c.id} className="cat-line sub">
                <CategoryIcon name={c.icon} size={16} />
                <span className="grow">{c.name}</span>
                <span>{formatMdl(c.total)}</span>
              </div>
            ))}
        </div>
      ))}
    </div>
  )
}

export default function ReportsPage() {
  const [tab, setTab] = useState<'month' | 'year'>('month')
  const [ym, setYm] = useState<YM>(() => ymFromDate())
  const [walletId, setWalletId] = useState('all')
  const [inc, setInc] = useState(false)
  const [wallets, setWallets] = useState<Wallet[]>([])
  const [cats, setCats] = useState<Cat[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const now = ymFromDate()

  useEffect(() => {
    if (!supabase) return
    let cancelled = false
    Promise.all([
      supabase.from('wallets').select('id, name').order('created_at'),
      supabase.from('categories').select('id, parent_id, name, icon'), // и архивные: статистика не меняется
    ]).then(([w, c]) => {
      if (cancelled) return
      if (w.error || c.error) return setError((w.error ?? c.error)!.message)
      setWallets(w.data ?? [])
      setCats(c.data ?? [])
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let cancelled = false
    const from = tab === 'month' ? ymKey(addMonths(ym, -1)) : ymKey({ y: ym.y, m: 0 })
    const to = tab === 'month' ? ymKey(addMonths(ym, 1)) : ymKey({ y: ym.y + 1, m: 0 })
    const pFrom = tab === 'month' ? ymKey(ym) : from
    const load = async () => {
      setLoading(true)
      let pq = client
        .from('transactions')
        .select('id, date, amount_bani, note')
        .eq('type', 'savings_purchase')
        .gte('date', pFrom)
        .lt('date', to)
        .order('date', { ascending: false })
      if (walletId !== 'all') pq = pq.eq('wallet_id', walletId)
      const [r, p] = await Promise.all([
        client.rpc('report_rows', {
          from_date: from,
          to_date: to,
          p_wallet: walletId === 'all' ? null : walletId,
        }),
        pq,
      ])
      if (cancelled) return
      setLoading(false)
      const err = r.error ?? p.error
      if (err) return setError(err.message)
      setError('')
      setRows((r.data ?? []) as Row[])
      setPurchases((p.data ?? []) as Purchase[])
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [tab, ym, walletId])

  const isCurrent = tab === 'month' ? ym.y === now.y && ym.m === now.m : ym.y === now.y
  const step = (n: number) => setYm((v) => (tab === 'month' ? addMonths(v, n) : { y: v.y + n, m: v.m }))

  const keys = tab === 'month' ? [ymKey(ym)] : yearKeys(ym.y)
  const sum = summarize(rows, keys, inc)
  const slices = breakdown(rows, keys, cats, inc)
  const prevSpent = tab === 'month' ? summarize(rows, [ymKey(addMonths(ym, -1))], inc).spent : 0
  const delta = tab === 'month' ? deltaPct(sum.spent, prevSpent) : null
  const empty = sum.spent === 0 && sum.income === 0 && sum.saved === 0 && sum.purchases === 0
  const title = tab === 'month' ? `${MONTH_NAMES[ym.m]} ${ym.y}` : String(ym.y)

  return (
    <div className="stack report">
      <h1>Отчёты</h1>

      <div className="segmented" role="radiogroup" aria-label="Период">
        {(['month', 'year'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={tab === t}
            className={tab === t ? 'on' : ''}
            onClick={() => setTab(t)}
          >
            {t === 'month' ? 'Месяц' : 'Год'}
          </button>
        ))}
      </div>

      <div className="segmented scroll" role="radiogroup" aria-label="Кошелёк">
        {wallets.map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={walletId === w.id}
            className={walletId === w.id ? 'on' : ''}
            onClick={() => setWalletId(w.id)}
          >
            {w.name}
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={walletId === 'all'}
          className={walletId === 'all' ? 'on' : ''}
          onClick={() => setWalletId('all')}
        >
          Всё
        </button>
      </div>

      <div className="period-nav">
        <button type="button" className="nav-arrow" aria-label="Назад" onClick={() => step(-1)}>
          ‹
        </button>
        <strong>{title}</strong>
        <button type="button" className="nav-arrow" aria-label="Вперёд" disabled={isCurrent} onClick={() => step(1)}>
          ›
        </button>
      </div>

      {error && (
        <p role="alert" className="login-error">
          {error}
        </p>
      )}

      <div className={loading ? 'stack loading' : 'stack'}>
        <div className="card stack">
          <span className="muted">{tab === 'month' ? 'Потрачено' : 'Потрачено за год'}</span>
          <div className="big-number">{formatMdl(sum.spent)}</div>
          {tab === 'month' && (
            <span className={`small ${delta !== null && delta > 0 ? 'worse' : delta !== null && delta < 0 ? 'better' : 'muted'}`}>
              {delta === null
                ? 'Нет данных за прошлый месяц'
                : delta === 0
                  ? 'Как в прошлом месяце'
                  : `На ${Math.abs(delta)}% ${delta > 0 ? 'больше' : 'меньше'}, чем в прошлом месяце`}
            </span>
          )}
        </div>

        <div className="tiles3">
          <div className="card tile-stat">
            <span className="muted small">Доход</span>
            <strong className="income">{formatMdl(sum.income)}</strong>
          </div>
          <div className="card tile-stat">
            <span className="muted small">Отложено</span>
            <strong>{formatMdl(sum.saved)}</strong>
          </div>
          {tab === 'month' && (
            <div className="card tile-stat">
              <span className="muted small">Осталось</span>
              <strong className={sum.left < 0 ? 'over' : ''}>{formatMdl(sum.left)}</strong>
            </div>
          )}
        </div>

        {empty && !loading && (
          <p className="muted">{tab === 'month' ? 'В этом месяце записей нет.' : 'В этом году записей нет.'}</p>
        )}

        {tab === 'year' && (
          <div className="card stack">
            <h2>По месяцам</h2>
            <BarsChart
              values={monthlySpent(rows, ym.y, inc)}
              labels={SHORT}
              ariaLabels={monthlySpent(rows, ym.y, inc).map(
                (v, i) => `${MONTH_NAMES[i]}: ${formatMdl(v)}. Открыть месяц`,
              )}
              activeIndex={ym.y === now.y ? now.m : -1}
              onSelect={(m) => {
                setYm({ y: ym.y, m })
                setTab('month')
              }}
            />
            <span className="muted small">Нажмите на столбик, чтобы открыть месяц.</span>
          </div>
        )}

        {slices.length > 0 && (
          <div className="card stack">
            <h2>{tab === 'month' ? 'Куда ушли деньги' : 'Топ категорий'}</h2>
            {tab === 'month' && (
              <Donut
                items={slices}
                center={formatMdl(sum.spent)}
                caption="потрачено"
                ariaLabel={`Траты по группам: ${slices.map((s) => `${s.name} ${formatMdl(s.total)}`).join(', ')}`}
              />
            )}
            <CategoryList
              slices={tab === 'year' ? slices.slice(0, 8) : slices}
              expandable={tab === 'month'}
              bars={tab === 'year'}
            />
          </div>
        )}

        {sum.purchases > 0 && (
          <div className="card stack">
            <h2>Покупки из накоплений</h2>
            <div className="kv">
              <span className="muted">Всего</span>
              <strong>{formatMdl(sum.purchases)}</strong>
            </div>
            {purchases.map((p) => (
              <div key={p.id} className="kv small">
                <span>
                  {p.note ?? 'Покупка'} <span className="muted">· {p.date}</span>
                </span>
                <span>{formatMdl(p.amount_bani)}</span>
              </div>
            ))}
            <label className="check muted">
              <input type="checkbox" checked={inc} onChange={(e) => setInc(e.target.checked)} />
              Включить в общие суммы
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
