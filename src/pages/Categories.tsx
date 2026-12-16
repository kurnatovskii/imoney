import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { CategoryIcon, ICON_NAMES } from '../lib/icons'
import './Money.css'

type Kind = 'expense' | 'income'
type Cat = { id: string; parent_id: string | null; kind: Kind; name: string; icon: string; archived: boolean }
type EditorState = { mode: 'new'; parentId: string | null } | { mode: 'edit'; id: string }

const byName = (a: Cat, b: Cat) => a.name.localeCompare(b.name, 'ru')

function Editor({
  kind,
  cats,
  state,
  onClose,
  onChanged,
}: {
  kind: Kind
  cats: Cat[]
  state: EditorState
  onClose: () => void
  onChanged: () => Promise<void>
}) {
  const existing = state.mode === 'edit' ? cats.find((c) => c.id === state.id) : undefined
  const isGroup = state.mode === 'edit' ? existing?.parent_id == null : state.parentId == null
  const [name, setName] = useState(existing?.name ?? '')
  const [icon, setIcon] = useState(existing?.icon ?? 'IconCircle')
  const [parentId, setParentId] = useState<string | null>(
    state.mode === 'edit' ? (existing?.parent_id ?? null) : state.parentId,
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // Есть ли записи: от этого зависит «Удалить» или «Архивировать».
  const [txCount, setTxCount] = useState<number | null>(state.mode === 'edit' ? null : 0)

  const childCount = existing ? cats.filter((c) => c.parent_id === existing.id).length : 0
  const id = existing?.id

  useEffect(() => {
    if (!id || !supabase) return
    let cancelled = false
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', id)
      .then(({ count }) => {
        if (!cancelled) setTxCount(count ?? 0)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const groups = cats.filter((c) => c.kind === 'expense' && c.parent_id == null && !c.archived).sort(byName)

  async function run(op: () => PromiseLike<{ error: { message: string } | null }>) {
    setBusy(true)
    const { error } = await op()
    setBusy(false)
    if (error) return setError(error.message)
    await onChanged()
    onClose()
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('Введите название')
    if (!supabase) return
    if (existing) {
      void run(() =>
        supabase!
          .from('categories')
          .update({ name: trimmed, icon, parent_id: isGroup ? null : parentId })
          .eq('id', existing.id),
      )
    } else {
      void run(() =>
        supabase!.from('categories').insert({ kind, name: trimmed, icon, parent_id: isGroup ? null : parentId }),
      )
    }
  }

  const hasUsage = childCount > 0 || (txCount ?? 0) > 0

  function archive(flag: boolean) {
    if (!existing || !supabase) return
    // Архив группы прячет и её подкатегории.
    void run(() =>
      supabase!.from('categories').update({ archived: flag }).or(`id.eq.${existing.id},parent_id.eq.${existing.id}`),
    )
  }

  function remove() {
    if (!existing || !supabase) return
    if (!confirm(`Удалить «${existing.name}» совсем?`)) return
    void run(() => supabase!.from('categories').delete().eq('id', existing.id))
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>
        {existing ? 'Изменить' : 'Новая'} {kind === 'income' ? 'категория дохода' : isGroup ? 'группа' : 'подкатегория'}
      </h2>
      <label className="field">
        <span className="muted">Название</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
      </label>
      {kind === 'expense' && !isGroup && (
        <label className="field">
          <span className="muted">Группа</span>
          <select value={parentId ?? ''} onChange={(e) => setParentId(e.target.value)} required>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      )}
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
      {error && (
        <p role="alert" className="login-error">
          {error}
        </p>
      )}
      <div className="row">
        <button className="btn" type="submit" disabled={busy}>
          Сохранить
        </button>
        <button className="btn ghost" type="button" onClick={onClose}>
          Отмена
        </button>
      </div>
      {existing && txCount !== null && (
        <div className="row">
          {existing.archived ? (
            <button className="btn ghost" type="button" disabled={busy} onClick={() => archive(false)}>
              Вернуть из архива
            </button>
          ) : hasUsage ? (
            <button className="btn ghost danger" type="button" disabled={busy} onClick={() => archive(true)}>
              Архивировать
            </button>
          ) : (
            <button className="btn ghost danger" type="button" disabled={busy} onClick={remove}>
              Удалить
            </button>
          )}
        </div>
      )}
      {existing && hasUsage && !existing.archived && (
        <p className="muted small">
          {childCount > 0 ? 'Есть подкатегории' : 'Есть записи'}: категорию можно только архивировать. Она
          скроется из выбора, а статистика не изменится.
        </p>
      )}
    </form>
  )
}

export default function CategoriesPage() {
  const [kind, setKind] = useState<Kind>('expense')
  const [cats, setCats] = useState<Cat[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [editor, setEditor] = useState<EditorState | null>(null)

  const load = useCallback(async () => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('categories')
      .select('id, parent_id, kind, name, icon, archived')
    if (error) setLoadError(error.message)
    else setCats(data as Cat[])
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Пока окно открыто: Esc закрывает, фон не прокручивается.
  useEffect(() => {
    if (!editor) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setEditor(null)
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [editor])

  const visible = (c: Cat) => showArchived || !c.archived
  const top = (cats ?? []).filter((c) => c.kind === kind && c.parent_id == null && visible(c)).sort(byName)
  const children = (id: string) => (cats ?? []).filter((c) => c.parent_id === id && visible(c)).sort(byName)

  const row = (c: Cat, sub = false) => (
    <button
      key={c.id}
      type="button"
      className={`cat-row${sub ? ' sub' : ''}${c.archived ? ' archived' : ''}`}
      onClick={() => setEditor({ mode: 'edit', id: c.id })}
    >
      <CategoryIcon name={c.icon} />
      <span>{c.name}</span>
      {c.archived && <span className="muted small">в архиве</span>}
    </button>
  )

  return (
    <div className="stack">
      <Link to="/settings" className="back">
        ← Настройки
      </Link>
      <h1>Категории</h1>
      <div className="segmented" role="radiogroup" aria-label="Тип">
        {(['expense', 'income'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            className={kind === k ? 'on' : ''}
            onClick={() => {
              setKind(k)
              setEditor(null)
            }}
          >
            {k === 'expense' ? 'Расходы' : 'Доходы'}
          </button>
        ))}
      </div>
      {loadError && <p className="login-error">{loadError}</p>}

      {editor && cats && (
        // Окно поверх экрана: форма всегда там, где вы сейчас, а не в начале страницы.
        <div className="sheet-backdrop" onClick={() => setEditor(null)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <Editor
              key={editor.mode === 'edit' ? editor.id : `new-${editor.parentId}`}
              kind={kind}
              cats={cats}
              state={editor}
              onClose={() => setEditor(null)}
              onChanged={load}
            />
          </div>
        </div>
      )}

      <div className="stack">
        {top.map((g) => (
          <div key={g.id} className="card cat-group">
            {row(g)}
            {kind === 'expense' && (
              <>
                {children(g.id).map((s) => row(s, true))}
                <button
                  type="button"
                  className="cat-row sub add"
                  onClick={() => setEditor({ mode: 'new', parentId: g.id })}
                >
                  + Подкатегория
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      <button className="btn" onClick={() => setEditor({ mode: 'new', parentId: null })}>
        + {kind === 'expense' ? 'Группа' : 'Категория дохода'}
      </button>
      <label className="check muted">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
        Показать архив
      </label>
    </div>
  )
}
