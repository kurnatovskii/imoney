import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import { baniToInput, formatMdl, parseMdl, progressPct } from '../lib/money'
import { safeUrl } from '../lib/budget'
import { shrinkToJpeg } from '../lib/image'
import { useToast } from '../components/Toast'
import './Money.css'
import './Wishes.css'

type Wish = {
  id: string
  title: string
  url: string | null
  image_url: string | null
  image_path: string | null
  price_bani: number | null
  note: string | null
  status: string
  created_by: string
  goal_id: string | null
}
type GoalInfo = { id: string; closed_at: string | null }
type Mode = { kind: 'new' } | { kind: 'edit'; id: string } | null

const ROW_MAX = 5
const overlay = (node: ReactNode) => createPortal(node, document.body)

const BUCKET = 'wish-images'
const changed = () => window.dispatchEvent(new Event('imoney:changed'))

export default function WishBoard() {
  const toast = useToast()
  const [wishes, setWishes] = useState<Wish[]>([])
  const [names, setNames] = useState<Record<string, string>>({})
  const [goals, setGoals] = useState<Record<string, GoalInfo>>({})
  const [saved, setSaved] = useState<Record<string, number>>({})
  const [targets, setTargets] = useState<Record<string, number | null>>({})
  const [mode, setMode] = useState<Mode>(null)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [image, setImage] = useState('')
  const [price, setPrice] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dropImage, setDropImage] = useState(false)
  const [preview, setPreview] = useState<{ src: string; title: string } | null>(null)
  const [signed, setSigned] = useState<Record<string, string>>({})
  const [allOpen, setAllOpen] = useState(false)

  const load = useCallback(async () => {
    if (!supabase) return
    const [w, m, g, s] = await Promise.all([
      supabase
        .from('wishes')
        .select('id, title, url, image_url, image_path, price_bani, note, status, created_by, goal_id')
        .neq('status', 'dropped')
        .order('created_at', { ascending: false }),
      supabase.from('members').select('user_id, name'),
      supabase.from('goals').select('id, closed_at, target_bani'),
      supabase.rpc('goal_summary'),
    ])
    const err = w.error ?? m.error ?? g.error ?? s.error
    if (err) return setError(err.message)
    setError('')
    const list = (w.data ?? []) as Wish[]
    setWishes(list)
    const paths = list.map((x) => x.image_path).filter((x): x is string => !!x)
    if (paths.length) {
      const sg = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600)
      setSigned(Object.fromEntries((sg.data ?? []).flatMap((x) => (x.signedUrl && x.path ? [[x.path, x.signedUrl] as [string, string]] : []))))
    }
    setNames(Object.fromEntries((m.data ?? []).map((x) => [x.user_id, x.name])))
    setGoals(Object.fromEntries((g.data ?? []).map((x) => [x.id, { id: x.id, closed_at: x.closed_at }])))
    setTargets(Object.fromEntries((g.data ?? []).map((x) => [x.id, x.target_bani])))
    setSaved(Object.fromEntries(((s.data ?? []) as { goal_id: string; saved_bani: number }[]).map((x) => [x.goal_id, x.saved_bani])))
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
    const onChanged = () => void load()
    window.addEventListener('imoney:changed', onChanged)
    return () => window.removeEventListener('imoney:changed', onChanged)
  }, [load])

  useEffect(() => {
    if (!preview) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPreview(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [preview])

  useEffect(() => {
    if (!allOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !preview && mode === null && setAllOpen(false)
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [allOpen, preview, mode])

  function openNew() {
    setMode({ kind: 'new' })
    setTitle('')
    setUrl('')
    setImage('')
    setPrice('')
    setNote('')
    setFile(null)
    setDropImage(false)
    setFormError('')
  }
  function openEdit(w: Wish) {
    setMode({ kind: 'edit', id: w.id })
    setTitle(w.title)
    setUrl(w.url ?? '')
    setImage(w.image_url ?? '')
    setPrice(w.price_bani != null ? baniToInput(w.price_bani) : '')
    setNote(w.note ?? '')
    setFile(null)
    setDropImage(false)
    setFormError('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !mode) return
    const t = title.trim()
    if (!t) return setFormError('Введите название')
    const bani = price.trim() ? parseMdl(price) : null
    if (price.trim() && (bani === null || bani < 0)) return setFormError('Цена: введите число, например 1200 или 99,50')
    const u = url.trim() ? safeUrl(url) : null
    if (url.trim() && !u) return setFormError('Ссылка должна начинаться с http:// или https://')
    const img = image.trim() ? safeUrl(image) : null
    if (image.trim() && !img) return setFormError('Адрес картинки должен начинаться с http:// или https://')
    const old = mode.kind === 'edit' ? wishes.find((x) => x.id === mode.id)?.image_path ?? null : null
    const row: Record<string, unknown> = { title: t, url: u, image_url: img, price_bani: bani, note: note.trim() || null }
    setBusy(true)
    let newPath: string | null = null
    if (file) {
      try {
        const blob = await shrinkToJpeg(file)
        newPath = `${crypto.randomUUID()}.jpg`
        const up = await supabase.storage.from(BUCKET).upload(newPath, blob, { contentType: 'image/jpeg' })
        if (up.error) throw new Error(up.error.message)
        row.image_path = newPath
        row.image_url = null
      } catch (err) {
        setBusy(false)
        return setFormError(err instanceof Error ? err.message : 'Не удалось загрузить картинку')
      }
    } else if (dropImage) {
      row.image_path = null
    }
    const { error } =
      mode.kind === 'new'
        ? await supabase.from('wishes').insert(row)
        : await supabase.from('wishes').update(row).eq('id', mode.id)
    if (error) {
      if (newPath) await supabase.storage.from(BUCKET).remove([newPath])
      setBusy(false)
      return setFormError(error.message)
    }
    if (old && (newPath || dropImage)) await supabase.storage.from(BUCKET).remove([old])
    setBusy(false)
    setMode(null)
    await load()
  }

  async function remove(w: Wish) {
    if (!supabase || !confirm(`Убрать «${w.title}» с доски?`)) return
    const { error } = await supabase.from('wishes').update({ status: 'dropped' }).eq('id', w.id)
    if (error) return setError(error.message)
    setMode(null)
    await load()
  }

  async function startSaving(w: Wish) {
    if (!supabase) return
    if (!w.price_bani || w.price_bani <= 0) {
      // без цены копить нельзя: сразу открываем форму с подсказкой
      openEdit(w)
      return setFormError('Чтобы копить, укажите цену желания')
    }
    const client = supabase
    setBusy(true)
    const g = await client.from('goals').insert({ name: w.title, target_bani: w.price_bani, icon: 'IconGift' }).select('id').single()
    if (g.error) {
      setBusy(false)
      toast({ message: g.error.message })
      return setError(g.error.message)
    }
    const u = await client.from('wishes').update({ goal_id: g.data.id, status: 'goal' }).eq('id', w.id)
    if (u.error) {
      await client.from('goals').delete().eq('id', g.data.id)
      setBusy(false)
      toast({ message: u.error.message })
      return setError(u.error.message)
    }
    setBusy(false)
    setAllOpen(false)
    toast({ message: `Копим на «${w.title}». Вносить можно в блоке «Цели» выше.` })
    changed()
  }

  // Купленное (цель закрыта) уходит с доски: оно видно в блоке «Куплено» на этой вкладке.
  const visibleWishes = wishes.filter(
    (w) => w.status !== 'bought' && !(w.goal_id && goals[w.goal_id]?.closed_at),
  )

  const row = visibleWishes.slice(0, ROW_MAX)
  const rest = visibleWishes.length - row.length

  const form = (
    <form className="card stack" onSubmit={submit}>
      <label className="field">
        <span className="muted">Название</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </label>
      <label className="field">
        <span className="muted">Цена, лей (необязательно)</span>
        <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
      </label>
      <label className="field">
        <span className="muted">Ссылка на товар</span>
        <input inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
      </label>
      <label className="field">
        <span className="muted">Фото с телефона или компьютера</span>
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      {mode?.kind === 'edit' && wishes.find((x) => x.id === mode.id)?.image_path && !file && (
        <label className="row small">
          <input type="checkbox" checked={dropImage} onChange={(e) => setDropImage(e.target.checked)} /> Убрать загруженную картинку
        </label>
      )}
      <label className="field">
        <span className="muted">…или адрес картинки в интернете</span>
        <input inputMode="url" value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://" />
      </label>
      <label className="field">
        <span className="muted">Заметка</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {formError && <p role="alert" className="login-error">{formError}</p>}
      <div className="row">
        <button className="btn" type="submit" disabled={busy}>Сохранить</button>
        <button className="btn ghost" type="button" onClick={() => setMode(null)}>Отмена</button>
        {mode?.kind === 'edit' && (
          <button
            className="btn ghost danger"
            type="button"
            onClick={() => {
              const w = wishes.find((x) => x.id === mode.id)
              if (w) void remove(w)
            }}
          >
            Убрать
          </button>
        )}
      </div>
    </form>
  )

  function renderCard(w: Wish) {
    const link = safeUrl(w.url)
    const img = w.image_path ? (signed[w.image_path] ?? null) : safeUrl(w.image_url)
    const goal = w.goal_id ? goals[w.goal_id] : undefined
    const have = w.goal_id ? (saved[w.goal_id] ?? 0) : 0
    const bought = goal?.closed_at != null
    return (
      <article key={w.id} className="card wish">
        {img && (
          <button
            type="button"
            className="wish-frame"
            onClick={() => setPreview({ src: img, title: w.title })}
            aria-label={`Открыть картинку: ${w.title}`}
          >
            <img src={img} alt="" loading="lazy" referrerPolicy="no-referrer" className="wish-img" />
          </button>
        )}
        <strong>{w.title}</strong>
        {w.price_bani != null && <span>{formatMdl(w.price_bani)}</span>}
        {w.note && <span className="muted small">{w.note}</span>}
        <span className="muted small">Добавил(а): {names[w.created_by] ?? '—'}</span>
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" className="small">
            Открыть ссылку
          </a>
        )}
        {goal && !bought && (
          <>
            <span className="bar ok" aria-hidden>
              <span style={{ width: `${progressPct(have, targets[goal.id] ?? null)}%` }} />
            </span>
            <span className="muted small">Накоплено {formatMdl(have)}. Вносить можно в блоке «Цели» выше.</span>
          </>
        )}
        {bought && <span className="small">Куплено</span>}
        <div className="row">
          {!w.goal_id && (
            <button className="btn" onClick={() => startSaving(w)} disabled={busy}>
              Копить
            </button>
          )}
          <button className="btn ghost" onClick={() => openEdit(w)}>Изменить</button>
        </div>
      </article>
    )
  }

  return (
    <section className="stack" aria-label="Доска желаний">
      <div className="wish-head">
        <h2>
          Доска желаний{visibleWishes.length > 0 && <span className="wish-count">{visibleWishes.length}</span>}
        </h2>
        <div className="row">
          {rest > 0 && (
            <button className="btn ghost small-btn" onClick={() => setAllOpen(true)}>Все ({visibleWishes.length})</button>
          )}
          {mode?.kind !== 'new' && <button className="btn small-btn" onClick={openNew}>+ Желание</button>}
        </div>
      </div>
      {error && <p role="alert" className="login-error">{error}</p>}
      {mode?.kind === 'new' && form}

      {visibleWishes.length === 0 && mode?.kind !== 'new' && <p className="muted">Пока пусто. Добавьте всё, что хочется.</p>}

      {row.length > 0 && (
        <div className="wish-row">
          {row.map(renderCard)}
          {rest > 0 && (
            <button className="wish-more" onClick={() => setAllOpen(true)}>
              <strong>+{rest}</strong>
              <span>Смотреть все</span>
            </button>
          )}
        </div>
      )}

      {allOpen && overlay(
        <div className="sheet-backdrop full" onClick={() => setAllOpen(false)}>
          <div className="sheet wish-all" role="dialog" aria-modal="true" aria-label="Все желания"
            onClick={(e) => {
              // тап мимо карточек и кнопок закрывает попап
              if (!(e.target as HTMLElement).closest('.wish, button, a, input, select')) setAllOpen(false)
            }}
          >
            <div className="wish-head">
              <h2>Все желания <span className="wish-count">{visibleWishes.length}</span></h2>
              <button className="btn ghost small-btn" onClick={() => setAllOpen(false)}>Закрыть</button>
            </div>
            <div className="wish-all-body">
            <div className="wish-grid">{visibleWishes.map(renderCard)}</div>
            </div>
          </div>
        </div>
      )}

      {mode?.kind === 'edit' && overlay(
        <div className="sheet-backdrop top" onClick={() => setMode(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Изменить желание" onClick={(e) => e.stopPropagation()}>
            {form}
          </div>
        </div>
      )}

      {preview && overlay(
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={preview.title} onClick={() => setPreview(null)}>
          <figure className="lightbox-frame" onClick={(e) => e.stopPropagation()}>
            <img src={preview.src} alt={preview.title} referrerPolicy="no-referrer" />
            <figcaption>{preview.title}</figcaption>
          </figure>
          <button type="button" className="lightbox-close" aria-label="Закрыть" onClick={() => setPreview(null)}>
            ×
          </button>
        </div>
      )}
    </section>
  )
}
