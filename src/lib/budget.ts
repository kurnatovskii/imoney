// Расчёты бюджетов. Деньги в бани (целые).
import type { Cat, Row } from './report'

export type Budget = { id: string; wallet_id: string; category_id: string; amount_bani: number }
export type Status = 'ok' | 'warning' | 'danger'

/** Сколько потрачено по бюджету за месяц: на группу — вместе с подкатегориями. Только тип expense. */
export function spentFor(budget: Budget, rows: Row[], cats: Cat[], monthKey: string): number {
  const ids = new Set([budget.category_id])
  for (const c of cats) if (c.parent_id === budget.category_id) ids.add(c.id)
  return rows
    .filter((r) => r.type === 'expense' && r.month === monthKey && r.category_id && ids.has(r.category_id))
    .reduce((a, r) => a + r.total_bani, 0)
}

/** ok — до 80%, warning — от 80% до лимита включительно, danger — перерасход. Лимит 0: любая трата — перерасход. */
export function statusOf(spent: number, limit: number): Status {
  if (spent > limit) return 'danger'
  if (limit > 0 && spent * 100 >= limit * 80) return 'warning'
  return 'ok'
}

/** Доля полоски 0..100. */
export function barPct(spent: number, limit: number): number {
  if (limit <= 0) return spent > 0 ? 100 : 0
  return Math.max(0, Math.min(100, (spent / limit) * 100))
}

/** Безопасная ссылка: только http(s). Иначе null (защита от javascript: в ссылках желаний). */
export function safeUrl(input: string | null | undefined): string | null {
  const s = (input ?? '').trim()
  if (!s) return null
  try {
    const u = new URL(s)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}
