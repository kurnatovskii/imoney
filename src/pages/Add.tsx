import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { CategoryIcon } from '../lib/icons'
import { formatMdl, parseMdl } from '../lib/money'
import { toDateInput } from '../lib/date'
import { useToast } from '../components/Toast'
import './Add.css'

type Kind = 'expense' | 'income'
type Cat = { id: string; parent_id: string | null; kind: Kind; name: string; icon: string; archived: boolean }
type Wallet = { id: string; name: string }

const LAST_WALLET = 'imoney-last-wallet'
const byName = (a: Cat, b: Cat) => a.name.localeCompare(b.name, 'ru')

export default function AddPage() {
  const navigate = useNavigate()
  const toast = useToast()

  const [kind, setKind] = useState<Kind>('expense')
  const [amount, setAmount] = useState('')
  const [wallets, setWallets] = useState<Wallet[] | null>(null)
  const [cats, setCats] = useState<Cat[] | null>(null)
  const [walletId, setWalletId] = useState('')
  const [groupId, setGroupId] = useState<string | null>(null)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [date, setDate] = useState(() => toDateInput())
  const [note, setNote] = useState('')
  const [adding, setAdding] = useState(false)
  const [newName, setNewName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supabase) return
    const client = supabase
    let cancelled = false
    Promise.all([
      client.from('wallets').select('id, name').order('created_at'),
      client.from('categories').select('id, parent_id, kind, name, icon, archived').eq('archived', false),
    ]).then(([w, c]) => {
      if (cancelled) return
      if (w.error || c.error) return setError((w.error ?? c.error)!.message)
      setWallets(w.data)
      setCats(c.data as Cat[])
      // Сначала кошелёк, выбранный на главной; если там «Всё», то последний использованный.
      const pref = [localStorage.getItem('imoney-home-view'), localStorage.getItem(LAST_WALLET)]
      const found = pref.map((id) => w.data.find((x) => x.id === id)).find(Boolean)
      setWalletId(found?.id ?? w.data[0]?.id ?? '')
    })
    return () => {
      cancelled = true
    }
  }, [])

  function switchKind(k: Kind) {
    setKind(k)
    setGroupId(null)
    setCategoryId(null)
    setAdding(false)
  }

  const all = cats ?? []
  const tiles =
    kind === 'income'
      ? all.filter((c) => c.kind === 'income').sort(byName)
      : groupId
        ? all.filter((c) => c.parent_id === groupId).sort(byName)
        : all.filter((c) => c.kind === 'expense' && c.parent_id == null).sort(byName)

  const selected = all.find((c) => c.id === categoryId)
  const group = all.find((c) => c.id === groupId)
  const selectedLabel = selected
    ? kind === 'expense' && group
      ? `${group.name} · ${selected.name}`
      : selected.name
    : null

  function pick(c: Cat) {
    if (kind === 'expense' && c.parent_id == null) {
      setGroupId(c.id)
      setCategoryId(null)
    } else {
      setCategoryId(c.id)
    }
  }

  async function createCategory() {
    const name = newName.trim()
    if (!name || !supabase) return
    const { data, error } = await supabase
      .from('categories')
      .insert({ kind, name, icon: 'IconCircle', parent_id: kind === 'expense' ? groupId : null })
      .select('id, parent_id, kind, name, icon, archived')
      .single()
    if (error) return setError(error.message)
    setCats((prev) => [...(prev ?? []), data as Cat])
    setCategoryId(data.id)
    setNewName('')
    setAdding(false)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const bani = parseMdl(amount)
    if (bani === null || bani <= 0) return setError('Введите сумму больше нуля')
    if (!walletId) return setError('Сначала добавьте кошелёк в Настройках')
    if (!categoryId) return setError('Выберите категорию')
    if (!supabase) return
    const client = supabase
    setBusy(true)
    const { data, error } = await client
      .from('transactions')
      .insert({
        wallet_id: walletId,
        type: kind,
        category_id: categoryId,
        amount_bani: bani,
        date,
        note: note.trim() || null,
      })
      .select('id')
      .single()
    setBusy(false)
    if (error) return setError(error.message)
    localStorage.setItem(LAST_WALLET, walletId)
    const id = data.id
    toast({
      message: `${kind === 'expense' ? 'Трата' : 'Доход'} ${formatMdl(bani)} сохранён${kind === 'expense' ? 'а' : ''}`,
      actionLabel: 'Отменить',
      onAction: async () => {
        await client.from('transactions').delete().eq('id', id)
        window.dispatchEvent(new Event('imoney:changed'))
      },
    })
    navigate('/')
  }

  return (
    <form className={`stack add ${kind}`} onSubmit={submit}>
      <h1>Добавить</h1>

      <div className="segmented" role="radiogroup" aria-label="Тип записи">
        {(['expense', 'income'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            className={kind === k ? `on ${k}` : ''}
            onClick={() => switchKind(k)}
          >
            {k === 'expense' ? 'Трата' : 'Доход'}
          </button>
        ))}
      </div>

      <label className="amount">
        <span className="muted">Сумма, лей</span>
        <input
          inputMode="decimal"
          placeholder="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          autoFocus
        />
      </label>

      <section className="stack" aria-label="Категория">
        <div className="cat-head">
          <span className="muted">{selectedLabel ? `Выбрано: ${selectedLabel}` : 'Категория'}</span>
          {kind === 'expense' && groupId && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setGroupId(null)
                setCategoryId(null)
                setAdding(false)
              }}
            >
              ← Группы
            </button>
          )}
        </div>
        <div className="tiles">
          {tiles.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`tile${c.id === categoryId ? ' on' : ''}`}
              onClick={() => pick(c)}
            >
              <CategoryIcon name={c.icon} size={24} bare />
              <span>{c.name}</span>
            </button>
          ))}
          {(kind === 'income' || groupId) && (
            <button type="button" className="tile new" onClick={() => setAdding(true)}>
              <span>+ Новая</span>
            </button>
          )}
        </div>
        {adding && (
          <div className="row">
            <input
              className="inline-input"
              placeholder="Название"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              autoFocus
            />
            <button type="button" className="btn" onClick={createCategory}>
              Создать
            </button>
          </div>
        )}
      </section>

      <div className="card stack">
        <label className="field">
          <span className="muted">Кошелёк</span>
          {wallets?.length === 0 ? (
            <Link to="/settings/wallets">Добавить кошелёк</Link>
          ) : (
            <select
              value={walletId}
              onChange={(e) => setWalletId(e.target.value)}
              disabled={!wallets}
            >
              {wallets?.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          )}
        </label>
        <label className="field">
          <span className="muted">Дата</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="field">
          <span className="muted">Заметка (необязательно)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>

      {error && (
        <p role="alert" className="login-error">
          {error}
        </p>
      )}
      <button className="btn save" type="submit" disabled={busy}>
        {busy ? 'Сохраняем…' : 'Сохранить'}
      </button>
    </form>
  )
}
