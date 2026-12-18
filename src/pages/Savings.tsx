import { IconArchive, IconArrowBackUp } from '@tabler/icons-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { baniToInput, formatMdl, parseMdl, progressPct } from '../lib/money'
import { toDateInput } from '../lib/date'
import { CategoryIcon, ICON_NAMES } from '../lib/icons'
import { useToast } from '../components/Toast'
import WishBoard from './WishBoard'
import './Savings.css'

type Goal = {
  id: string
  name: string
  target_bani: number | null
  is_cushion: boolean
  icon: string
  closed_at: string | null
  archived_at: string | null
}
type Wallet = { id: string; name: string }
type Mode = { id: string; kind: 'deposit' | 'buy' | 'edit' } | { id: 'new'; kind: 'new' }

const changed = () => window.dispatchEvent(new Event('imoney:changed'))

function defaultWallet(wallets: Wallet[]): string {
  const pref = [localStorage.getItem('imoney-home-view'), localStorage.getItem('imoney-last-wallet')]
  return pref.map((id) => wallets.find((w) => w.id === id)).find(Boolean)?.id ?? wallets[0]?.id ?? ''
}

function Bar({ pct }: { pct: number }) {
  return (
    <span className="bar ok" aria-hidden>
      <span style={{ width: `${pct}%` }} />
    </span>
  )
}

export default function SavingsPage() {
  const toast = useToast()
  const [goals, setGoals] = useState<Goal[] | null>(null)
  const [saved, setSaved] = useState<Record<string, number>>({})
  const [wallets, setWallets] = useState<Wallet[]>([])
  const [mode, setMode] = useState<Mode | null>(null)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  // Поля форм (одна форма открыта за раз)
  const [amount, setAmount] = useState('')
  const [walletId, setWalletId] = useState('')
  const [targetGoal, setTargetGoal] = useState('')
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [icon, setIcon] = useState('IconStar')

  const load = useCallback(async () => {
    if (!supabase) return
    const [g, s, w] = await Promise.all([
      supabase.from('goals').select('id, name, target_bani, is_cushion, icon, closed_at, archived_at').order('created_at'),
      supabase.rpc('goal_summary'),
      supabase.from('wallets').select('id, name').order('created_at'),
    ])
    const err = g.error ?? s.error ?? w.error
    if (err) return setError(err.message)
    setError('')
    setGoals(g.data)
    setSaved(Object.fromEntries((s.data as { goal_id: string; saved_bani: number }[]).map((x) => [x.goal_id, x.saved_bani])))
    setWallets(w.data ?? [])
  }, [])

  useEffect(() => {
    void load()
    const onChanged = () => void load()
    window.addEventListener('imoney:changed', onChanged)
    return () => window.removeEventListener('imoney:changed', onChanged)
  }, [load])

  const cushion = goals?.find((g) => g.is_cushion)
  const active = (goals ?? []).filter((g) => !g.is_cushion && !g.closed_at)
  const closed = (goals ?? []).filter((g) => !g.is_cushion && g.closed_at)
  const boughtList = closed.filter((g) => !g.archived_at)
  const archivedList = closed.filter((g) => g.archived_at)
  const sum = (list: Goal[]) => list.reduce((a, g) => a + (saved[g.id] ?? 0), 0)
  const cushionSaved = cushion ? (saved[cushion.id] ?? 0) : 0
  const goalsSaved = sum(active) + sum(closed)

  function open(m: Mode, g?: Goal) {
    setMode(m)
    setFormError('')
    setWalletId(defaultWallet(wallets))
    if (m.kind === 'deposit') {
      setAmount('')
      setTargetGoal(m.id)
    } else if (m.kind === 'buy' && g) {
      setAmount(baniToInput(saved[g.id] ?? 0))
    } else if (m.kind === 'edit' && g) {
      setName(g.name)
      setTarget(g.target_bani != null ? baniToInput(g.target_bani) : '')
      setIcon(g.icon)
    } else if (m.kind === 'new') {
      setName('')
      setTarget('')
      setIcon('IconStar')
    }
  }
  const close = () => setMode(null)

  async function submitDeposit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    const client = supabase
    const bani = parseMdl(amount)
    if (bani === null || bani <= 0) return setFormError('Введите сумму больше нуля')
    if (!walletId) return setFormError('Выберите кошелёк')
    setBusy(true)
    const { data, error } = await client
      .from('transactions')
      .insert({
        wallet_id: walletId,
        type: 'savings_deposit',
        goal_id: targetGoal,
        amount_bani: bani,
        date: toDateInput(),
      })
      .select('id')
      .single()
    setBusy(false)
    if (error) return setFormError(error.message)
    localStorage.setItem('imoney-last-wallet', walletId)
    const id = data.id
    close()
    changed()
    toast({
      message: `Отложено ${formatMdl(bani)}`,
      actionLabel: 'Отменить',
      onAction: async () => {
        await client.from('transactions').delete().eq('id', id)
        changed()
      },
    })
  }

  async function submitBuy(e: FormEvent, goal: Goal) {
    e.preventDefault()
    if (!supabase) return
    const client = supabase
    const bani = parseMdl(amount)
    const have = saved[goal.id] ?? 0
    if (bani === null || bani <= 0) return setFormError('Введите сумму больше нуля')
    if (bani > have) return setFormError(`Накоплено только ${formatMdl(have)}`)
    if (!walletId) return setFormError('Выберите кошелёк')
    setBusy(true)
    const { data, error } = await client
      .from('transactions')
      .insert({
        wallet_id: walletId,
        type: 'savings_purchase',
        goal_id: goal.id,
        amount_bani: bani,
        date: toDateInput(),
        note: goal.name,
      })
      .select('id')
      .single()
    if (error) {
      setBusy(false)
      return setFormError(error.message)
    }
    const id = data.id
    const upd = await client.from('goals').update({ closed_at: new Date().toISOString() }).eq('id', goal.id)
    setBusy(false)
    if (upd.error) {
      // Не оставляем «покупку» без закрытой цели.
      await client.from('transactions').delete().eq('id', id)
      return setFormError(upd.error.message)
    }
    // Желание, из которого сделана цель, тоже становится купленным.
    await client.from('wishes').update({ status: 'bought' }).eq('goal_id', goal.id)
    close()
    changed()
    toast({
      message: `Куплено: ${goal.name}`,
      actionLabel: 'Отменить',
      onAction: async () => {
        await client.from('transactions').delete().eq('id', id)
        await client.from('goals').update({ closed_at: null }).eq('id', goal.id)
        await client.from('wishes').update({ status: 'goal' }).eq('goal_id', goal.id)
        changed()
      },
    })
  }

  async function submitGoal(e: FormEvent, existing?: Goal) {
    e.preventDefault()
    if (!supabase) return
    const trimmed = name.trim()
    const bani = parseMdl(target)
    if (!trimmed) return setFormError('Введите название')
    if (bani === null || bani <= 0) return setFormError('Введите сумму цели больше нуля')
    setBusy(true)
    const row = { name: trimmed, target_bani: bani, icon }
    const { error } = existing
      ? await supabase.from('goals').update(row).eq('id', existing.id)
      : await supabase.from('goals').insert(row)
    setBusy(false)
    if (error) return setFormError(error.message)
    close()
    changed()
  }

  async function setArchived(g: Goal, on: boolean) {
    if (!supabase) return
    const { error } = await supabase
      .from('goals')
      .update({ archived_at: on ? new Date().toISOString() : null })
      .eq('id', g.id)
    if (error) return setError(error.message)
    changed()
  }

  async function removeGoal(g: Goal) {
    if (!supabase) return
    if (!confirm(`Удалить цель «${g.name}»?`)) return
    const { error } = await supabase.from('goals').delete().eq('id', g.id)
    if (error) {
      setFormError(
        error.code === '23503' ? 'У цели уже есть взносы, удалить её нельзя.' : error.message,
      )
      return
    }
    close()
    changed()
  }

  const walletSelect = (
    <label className="field">
      <span className="muted">Из кошелька</span>
      <select value={walletId} onChange={(e) => setWalletId(e.target.value)}>
        {wallets.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </select>
    </label>
  )

  const errorLine = formError && (
    <p role="alert" className="login-error">
      {formError}
    </p>
  )

  function goalForm(existing?: Goal) {
    return (
      <form key={existing?.id ?? 'new'} className="card stack" onSubmit={(e) => submitGoal(e, existing)}>
        <label className="field">
          <span className="muted">Название</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
        <label className="field">
          <span className="muted">Нужная сумма, лей</span>
          <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        </label>
        <div className="field">
          <span className="muted">Иконка</span>
          <div className="icon-grid" role="radiogroup" aria-label="Иконка">
            {ICON_NAMES.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={icon === n}
                aria-label={n.replace(/^Icon/, '')}
                className={icon === n ? 'on' : ''}
                onClick={() => setIcon(n)}
              >
                <CategoryIcon name={n} bare />
              </button>
            ))}
          </div>
        </div>
        {errorLine}
        <div className="row">
          <button className="btn" type="submit" disabled={busy}>Сохранить</button>
          <button className="btn ghost" type="button" onClick={close}>Отмена</button>
          {existing && (
            <button className="btn ghost danger" type="button" onClick={() => removeGoal(existing)}>
              Удалить
            </button>
          )}
        </div>
      </form>
    )
  }

  function goalCard(g: Goal) {
    const have = saved[g.id] ?? 0
    const pct = progressPct(have, g.target_bani)
    const reached = g.target_bani != null && have >= g.target_bani
    const m = mode && mode.id === g.id ? mode : null

    if (m?.kind === 'deposit') {
      return (
        <form key={g.id} className="card stack" onSubmit={submitDeposit}>
          <strong>Внести</strong>
          <label className="field">
            <span className="muted">Сумма, лей</span>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </label>
          <label className="field">
            <span className="muted">Куда</span>
            <select value={targetGoal} onChange={(e) => setTargetGoal(e.target.value)}>
              {[...(cushion ? [cushion] : []), ...active].map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          {walletSelect}
          {errorLine}
          <div className="row">
            <button className="btn" type="submit" disabled={busy}>Внести</button>
            <button className="btn ghost" type="button" onClick={close}>Отмена</button>
          </div>
        </form>
      )
    }
    if (m?.kind === 'buy') {
      const typed = parseMdl(amount)
      return (
        <form key={g.id} className="card stack" onSubmit={(e) => submitBuy(e, g)}>
          <strong>Куплено: {g.name}</strong>
          <label className="field">
            <span className="muted">Сколько списать из накоплений, лей</span>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </label>
          {walletSelect}
          <p className="muted small">
            Остаток кошелька не изменится, в «Потрачено» покупка не войдёт. Накоплено сейчас: {formatMdl(have)}.
            {typed !== null && typed > 0 && typed < have && (
              <> Разница {formatMdl(have - typed)} останется в накоплениях.</>
            )}
          </p>
          {errorLine}
          <div className="row">
            <button className="btn" type="submit" disabled={busy}>Куплено</button>
            <button className="btn ghost" type="button" onClick={close}>Отмена</button>
          </div>
        </form>
      )
    }
    if (m?.kind === 'edit') return goalForm(g)

    return (
      <div key={g.id} className={`card stack${reached ? ' goal-reached' : ''}`}>
        <div className="kv">
          <span className="goal-title">
            <CategoryIcon name={g.icon} size={22} />
            <strong>{g.name}</strong>
          </span>
          <span className={reached ? 'reached-badge' : 'muted'}>
            {reached ? 'Цель достигнута' : g.target_bani != null ? `${Math.round(pct)}%` : ''}
          </span>
        </div>
        {g.target_bani != null && <Bar pct={pct} />}
        <div className="muted small">
          {formatMdl(have)}
          {g.target_bani != null && ` из ${formatMdl(g.target_bani)}`}
        </div>
        <div className="row">
          {/* Цель достигнута: главная кнопка — «Куплено», «Внести» отходит на второй план */}
          <button className={reached ? 'btn ghost' : 'btn'} onClick={() => open({ id: g.id, kind: 'deposit' }, g)}>
            Внести
          </button>
          <button
            className={reached ? 'btn success' : 'btn ghost'}
            onClick={() => open({ id: g.id, kind: 'buy' }, g)}
            disabled={have <= 0}
          >
            Куплено
          </button>
          <button className="btn ghost" onClick={() => open({ id: g.id, kind: 'edit' }, g)}>Изменить</button>
        </div>
      </div>
    )
  }

  return (
    <div className="stack">
      <h1>Желания</h1>
      {error && <p role="alert" className="login-error">{error}</p>}

      {goals && (
        <>
          <div className="card stack">
            <div className="kv total-row">
              <span className="muted">Накоплено</span>
              <strong className="big">{formatMdl(cushionSaved + goalsSaved)}</strong>
            </div>
            <div className="kv"><span className="muted">Подушка</span><span>{formatMdl(cushionSaved)}</span></div>
            <div className="kv"><span className="muted">Цели</span><span>{formatMdl(goalsSaved)}</span></div>
          </div>

          <h2>Подушка безопасности</h2>
          {cushion ? (
            mode?.id === cushion.id && mode.kind === 'deposit' ? (
              goalCard(cushion)
            ) : (
              <div className="card stack">
                <div className="kv">
                  <span className="goal-title">
                    <CategoryIcon name={cushion.icon} size={22} />
                    <strong>{cushion.name}</strong>
                  </span>
                  <span>{formatMdl(cushionSaved)}</span>
                </div>
                <p className="muted small">Накопления без цели и без срока.</p>
                <div className="row">
                  <button className="btn" onClick={() => open({ id: cushion.id, kind: 'deposit' }, cushion)}>
                    Внести
                  </button>
                </div>
              </div>
            )
          ) : (
            <p className="muted">Подушка не создана. Выполните миграцию 0005.</p>
          )}

          <h2>Цели</h2>
          {active.length === 0 && mode?.kind !== 'new' && (
            <p className="muted">Активных целей нет. Добавьте первую.</p>
          )}
          {active.map(goalCard)}
          {mode?.kind === 'new' ? (
            goalForm()
          ) : (
            <button className="btn" onClick={() => open({ id: 'new', kind: 'new' })}>
              + Цель
            </button>
          )}

          <WishBoard />

          {closed.length > 0 && (
            // Свёрнуто по умолчанию, чтобы купленное не мозолило глаза.
            <details className="card bought">
              <summary>
                <span>Куплено</span>
                <span className="muted small">{boughtList.length}</span>
              </summary>
              <div className="stack bought-list">
                {boughtList.length === 0 && <p className="muted small">Всё убрано в архив.</p>}
                {boughtList.map((g) => (
                  <div key={g.id} className="kv bought-row">
                    <span className="goal-title">
                      <CategoryIcon name={g.icon} size={20} />
                      <span>
                        {g.name}
                        <span className="muted small"> · {g.closed_at?.slice(0, 10)}</span>
                      </span>
                    </span>
                    <button className="icon-btn" onClick={() => setArchived(g, true)} aria-label={`В архив: ${g.name}`} title="В архив">
                      <IconArchive size={20} stroke={1.8} />
                    </button>
                  </div>
                ))}
                {archivedList.length > 0 && (
                  <details className="bought-archive">
                    <summary className="muted small">Архив ({archivedList.length})</summary>
                    <div className="stack bought-list">
                      {archivedList.map((g) => (
                        <div key={g.id} className="kv bought-row">
                          <span className="goal-title muted">
                            <CategoryIcon name={g.icon} size={20} />
                            <span>
                              {g.name}
                              <span className="small"> · {g.closed_at?.slice(0, 10)}</span>
                            </span>
                          </span>
                          <button className="icon-btn" onClick={() => setArchived(g, false)} aria-label={`Вернуть из архива: ${g.name}`} title="Вернуть">
                            <IconArrowBackUp size={20} stroke={1.8} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </details>
          )}
        </>
      )}
    </div>
  )
}
