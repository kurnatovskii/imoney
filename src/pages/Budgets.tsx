import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { baniToInput, formatMdl, parseMdl } from '../lib/money'
import { CategoryIcon } from '../lib/icons'
import { addMonths, MONTH_NAMES, ymFromDate, ymKey, type Cat, type Row, type YM } from '../lib/report'
import { barPct, spentFor, statusOf, type Budget } from '../lib/budget'
import './Money.css'
import './Home.css'
import './Reports.css'

type Wallet = { id: string; name: string }
type CatFull = Cat & { archived: boolean }
type Mode = { kind: 'new' } | { kind: 'edit'; id: string } | null

const lastDay = (ym: YM) => {
  const d = new Date(ym.y, ym.m + 1, 0).getDate()
  return `${ym.y}-${String(ym.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export default function BudgetsPage() {
  const [wallets, setWallets] = useState<Wallet[]>([])
  const [cats, setCats] = useState<CatFull[]>([])
  const [walletId, setWalletId] = useState('')
  const [ym, setYm] = useState<YM>(() => ymFromDate())
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const [mode, setMode] = useState<Mode>(null)
  const [catId, setCatId] = useState('')
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  // Кошельки и категории расходов (в том числе архивные: их бюджеты и траты остаются видны).
  useEffect(() => {
    if (!supabase) return
    const client = supabase
    void Promise.all([
      client.from('wallets').select('id, name').order('created_at'),
      client.from('categories').select('id, parent_id, name, icon, archived').eq('kind', 'expense'),
    ]).then(([w, c]) => {
      if (w.error || c.error) return setError((w.error ?? c.error)!.message)
      const list = w.data ?? []
      setWallets(list)
      setCats((c.data ?? []) as CatFull[])
      const pref = [localStorage.getItem('imoney-home-view'), localStorage.getItem('imoney-last-wallet')]
      setWalletId(pref.map((id) => list.find((x) => x.id === id)).find(Boolean)?.id ?? list[0]?.id ?? '')
    })
  }, [])

  const load = useCallback(async () => {
    if (!supabase || !walletId) return
    const [b, r] = await Promise.all([
      supabase.from('budgets').select('id, wallet_id, category_id, amount_bani').eq('wallet_id', walletId),
      supabase.rpc('report_rows', { from_date: ymKey(ym), to_date: lastDay(ym), p_wallet: walletId }),
    ])
    if (b.error || r.error) return setError((b.error ?? r.error)!.message)
    setError('')
    setBudgets((b.data ?? []) as Budget[])
    setRows((r.data ?? []) as Row[])
  }, [walletId, ym])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
    const onChanged = () => void load()
    window.addEventListener('imoney:changed', onChanged)
    return () => window.removeEventListener('imoney:changed', onChanged)
  }, [load])

  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats])
  const label = (id: string) => {
    const c = catById.get(id)
    if (!c) return 'Категория удалена'
    const p = c.parent_id ? catById.get(c.parent_id) : undefined
    return p ? `${p.name} · ${c.name}` : `${c.name} (вся группа)`
  }

  const key = ymKey(ym)
  const items = budgets
    .map((b) => ({ b, spent: spentFor(b, rows, cats, key) }))
    .sort((a, z) => label(a.b.category_id).localeCompare(label(z.b.category_id), 'ru'))
  const totalLimit = budgets.reduce((a, b) => a + b.amount_bani, 0)
  const totalSpent = items.reduce((a, i) => a + i.spent, 0)

  const taken = new Set(budgets.map((b) => b.category_id))
  const groups = cats.filter((c) => !c.parent_id && !c.archived).sort((a, z) => a.name.localeCompare(z.name, 'ru'))

  function openNew() {
    setMode({ kind: 'new' })
    setCatId('')
    setAmount('')
    setFormError('')
  }
  function openEdit(b: Budget) {
    setMode({ kind: 'edit', id: b.id })
    setAmount(baniToInput(b.amount_bani))
    setFormError('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !mode) return
    const bani = parseMdl(amount)
    if (bani === null || bani <= 0) return setFormError('Введите лимит больше нуля')
    setBusy(true)
    let err: string | undefined
    if (mode.kind === 'new') {
      if (!catId) {
        setBusy(false)
        return setFormError('Выберите категорию')
      }
      err = (await supabase.from('budgets').insert({ wallet_id: walletId, category_id: catId, amount_bani: bani })).error?.message
    } else {
      err = (await supabase.from('budgets').update({ amount_bani: bani }).eq('id', mode.id)).error?.message
    }
    setBusy(false)
    if (err) return setFormError(err)
    setMode(null)
    await load()
  }

  async function remove(b: Budget) {
    if (!supabase || !confirm(`Удалить бюджет «${label(b.category_id)}»?`)) return
    const { error } = await supabase.from('budgets').delete().eq('id', b.id)
    if (error) return setFormError(error.message)
    setMode(null)
    await load()
  }

  const isCurrent = ymKey(ym) === ymKey(ymFromDate())

  const form = (
    <form className="card stack" onSubmit={submit}>
      {mode?.kind === 'new' ? (
        <label className="field">
          <span className="muted">Категория</span>
          <select value={catId} onChange={(e) => setCatId(e.target.value)} autoFocus>
            <option value="">Выберите…</option>
            {groups.map((g) => {
              const subs = cats
                .filter((c) => c.parent_id === g.id && !c.archived && !taken.has(c.id))
                .sort((a, z) => a.name.localeCompare(z.name, 'ru'))
              return (
                <optgroup key={g.id} label={g.name}>
                  {!taken.has(g.id) && <option value={g.id}>Вся группа «{g.name}»</option>}
                  {subs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </optgroup>
              )
            })}
          </select>
        </label>
      ) : (
        <strong>{mode?.kind === 'edit' ? label(budgets.find((b) => b.id === mode.id)?.category_id ?? '') : ''}</strong>
      )}
      <label className="field">
        <span className="muted">Лимит на месяц, лей</span>
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus={mode?.kind === 'edit'} />
      </label>
      {formError && (
        <p role="alert" className="login-error">
          {formError}
        </p>
      )}
      <div className="row">
        <button className="btn" type="submit" disabled={busy}>Сохранить</button>
        <button className="btn ghost" type="button" onClick={() => setMode(null)}>Отмена</button>
        {mode?.kind === 'edit' && (
          <button
            className="btn ghost danger"
            type="button"
            onClick={() => {
              const b = budgets.find((x) => x.id === mode.id)
              if (b) void remove(b)
            }}
          >
            Удалить
          </button>
        )}
      </div>
    </form>
  )

  return (
    <div className="stack">
      <h1>Бюджеты</h1>

      <div className="segmented scroll" role="radiogroup" aria-label="Кошелёк">
        {wallets.map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={walletId === w.id}
            className={walletId === w.id ? 'on' : ''}
            onClick={() => {
              setWalletId(w.id)
              setMode(null)
            }}
          >
            {w.name}
          </button>
        ))}
      </div>

      <div className="period-nav">
        <button type="button" className="nav-arrow" aria-label="Назад" onClick={() => setYm(addMonths(ym, -1))}>‹</button>
        <strong>{MONTH_NAMES[ym.m]} {ym.y}</strong>
        <button type="button" className="nav-arrow" aria-label="Вперёд" disabled={isCurrent} onClick={() => setYm(addMonths(ym, 1))}>›</button>
      </div>

      {error && <p role="alert" className="login-error">{error}</p>}

      {budgets.length > 0 && (
        <div className="card stack">
          <div className="kv"><span className="muted">Потрачено по бюджетам</span><strong>{formatMdl(totalSpent)}</strong></div>
          <div className="kv"><span className="muted">Сумма лимитов</span><span>{formatMdl(totalLimit)}</span></div>
        </div>
      )}

      {items.length === 0 && mode?.kind !== 'new' && (
        <p className="muted">Бюджетов для этого кошелька нет. Лимит можно поставить на группу целиком или на подкатегорию.</p>
      )}

      {items.map(({ b, spent }) => {
        if (mode?.kind === 'edit' && mode.id === b.id) return <div key={b.id}>{form}</div>
        const st = statusOf(spent, b.amount_bani)
        const c = catById.get(b.category_id)
        return (
          <button
            key={b.id}
            type="button"
            className="card stack budget-card"
            onClick={() => openEdit(b)}
            aria-label={`${label(b.category_id)}: изменить лимит`}
          >
            <div className="kv">
              <span className="budget-name">
                <CategoryIcon name={c?.icon ?? ''} size={20} /> {label(b.category_id)}
              </span>
              <span className="small">{formatMdl(spent)} из {formatMdl(b.amount_bani)}</span>
            </div>
            <span className={`bar ${st}`} aria-hidden>
              <span style={{ width: `${barPct(spent, b.amount_bani)}%` }} />
            </span>
            <span className={`small ${st === 'danger' ? 'worse' : 'muted'}`}>
              {st === 'danger'
                ? `Перерасход ${formatMdl(spent - b.amount_bani)}`
                : `Осталось ${formatMdl(b.amount_bani - spent)}`}
            </span>
          </button>
        )
      })}

      {mode?.kind === 'new' ? (
        form
      ) : (
        <button className="btn" onClick={openNew} disabled={!walletId}>+ Бюджет</button>
      )}
    </div>
  )
}
