// Расчёты для отчётов. Все суммы в бани (целые). Данные приходят из report_rows().

export type Row = { month: string; type: string; category_id: string | null; total_bani: number }
export type Cat = { id: string; parent_id: string | null; name: string; icon: string }
export type YM = { y: number; m: number } // m: 0..11

export const NONE_ID = '_none'
export const PURCHASES_ID = '_purchases'

export const MONTH_NAMES = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

const pad = (n: number) => String(n).padStart(2, '0')

/** Ключ месяца в формате, который отдаёт база: «2026-12-01». */
export const ymKey = ({ y, m }: YM) => `${y}-${pad(m + 1)}-01`

export function addMonths({ y, m }: YM, n: number): YM {
  const t = y * 12 + m + n
  return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 }
}

export const ymFromDate = (d: Date = new Date()): YM => ({ y: d.getFullYear(), m: d.getMonth() })

export const yearKeys = (y: number) => Array.from({ length: 12 }, (_, m) => ymKey({ y, m }))

function total(rows: Row[], months: string[], type: string): number {
  const set = new Set(months)
  return rows
    .filter((r) => r.type === type && set.has(r.month))
    .reduce((a, r) => a + r.total_bani, 0)
}

export type Summary = { spent: number; income: number; saved: number; purchases: number; left: number }

/**
 * spent — траты; income — доходы; saved — отложено (взносы); purchases — покупки из накоплений.
 * left = доход − траты − отложено. Покупки из накоплений в «потрачено» не входят,
 * пока includePurchases не включён.
 */
export function summarize(rows: Row[], months: string[], includePurchases = false): Summary {
  const purchases = total(rows, months, 'savings_purchase')
  const spent = total(rows, months, 'expense') + (includePurchases ? purchases : 0)
  const income = total(rows, months, 'income')
  const saved = total(rows, months, 'savings_deposit')
  return { spent, income, saved, purchases, left: income - spent - saved }
}

export type Slice = { id: string; name: string; icon: string; total: number; children: Slice[] }

/** Траты по группам с подкатегориями, от большего к меньшему. */
export function breakdown(rows: Row[], months: string[], cats: Cat[], includePurchases = false): Slice[] {
  const set = new Set(months)
  const byCat = new Map<string | null, number>()
  for (const r of rows) {
    if (r.type === 'expense' && set.has(r.month)) {
      byCat.set(r.category_id, (byCat.get(r.category_id) ?? 0) + r.total_bani)
    }
  }
  const catMap = new Map(cats.map((c) => [c.id, c]))
  const groups = new Map<string, Slice>()
  const ensure = (id: string, name: string, icon: string) => {
    let g = groups.get(id)
    if (!g) groups.set(id, (g = { id, name, icon, total: 0, children: [] }))
    return g
  }
  const none = () => ensure(NONE_ID, 'Без категории', 'IconQuestionMark')

  for (const [cid, amount] of byCat) {
    if (amount <= 0) continue
    const c = cid ? catMap.get(cid) : undefined
    if (!c) {
      none().total += amount
    } else if (c.parent_id) {
      const parent = catMap.get(c.parent_id)
      const g = parent ? ensure(parent.id, parent.name, parent.icon) : none()
      g.total += amount
      g.children.push({ id: c.id, name: c.name, icon: c.icon, total: amount, children: [] })
    } else {
      ensure(c.id, c.name, c.icon).total += amount
    }
  }

  const byTotal = (a: Slice, b: Slice) => b.total - a.total
  const result = [...groups.values()].sort(byTotal)
  for (const g of result) g.children.sort(byTotal)

  if (includePurchases) {
    const p = total(rows, months, 'savings_purchase')
    if (p > 0) result.push({ id: PURCHASES_ID, name: 'Покупки из накоплений', icon: 'IconPigMoney', total: p, children: [] })
  }
  return result
}

/** Траты по месяцам года: массив из 12 значений. */
export function monthlySpent(rows: Row[], y: number, includePurchases = false): number[] {
  return yearKeys(y).map((k) => summarize(rows, [k], includePurchases).spent)
}

/** Изменение в процентах относительно прошлого периода; null, если сравнивать не с чем. */
export function deltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return Math.round(((current - previous) / previous) * 100)
}
