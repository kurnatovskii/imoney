import { describe, expect, it } from 'vitest'
import {
  NONE_ID,
  PURCHASES_ID,
  addMonths,
  breakdown,
  deltaPct,
  monthlySpent,
  summarize,
  ymKey,
  type Cat,
  type Row,
} from './report'

const cats: Cat[] = [
  { id: 'food', parent_id: null, name: 'Еда', icon: 'IconToolsKitchen2' },
  { id: 'coffee', parent_id: 'food', name: 'Кофе', icon: 'IconCoffee' },
  { id: 'shop', parent_id: 'food', name: 'Продукты', icon: 'IconShoppingCart' },
  { id: 'bus', parent_id: null, name: 'Транспорт', icon: 'IconBus' },
  { id: 'bus-other', parent_id: 'bus', name: 'Другое', icon: 'IconDots' },
]
const DEC = '2026-12-01'
const NOV = '2026-11-01'
const row = (month: string, type: string, category_id: string | null, total_bani: number): Row => ({
  month,
  type,
  category_id,
  total_bani,
})

const rows: Row[] = [
  row(DEC, 'expense', 'coffee', 5000),
  row(DEC, 'expense', 'shop', 20000),
  row(DEC, 'expense', 'bus-other', 3000),
  row(DEC, 'income', 'salary', 100000),
  row(DEC, 'savings_deposit', null, 10000),
  row(DEC, 'savings_purchase', null, 40000),
  row(DEC, 'adjustment', null, 700),
  row(NOV, 'expense', 'coffee', 8000),
]

describe('даты месяцев', () => {
  it('ключ месяца и переходы через год', () => {
    expect(ymKey({ y: 2026, m: 11 })).toBe('2026-12-01')
    expect(addMonths({ y: 2026, m: 11 }, 1)).toEqual({ y: 2027, m: 0 })
    expect(addMonths({ y: 2026, m: 0 }, -1)).toEqual({ y: 2025, m: 11 })
    expect(addMonths({ y: 2026, m: 5 }, -18)).toEqual({ y: 2024, m: 11 })
  })
})

describe('summarize', () => {
  it('траты, доход, отложено, осталось', () => {
    expect(summarize(rows, [DEC])).toEqual({
      spent: 28000,
      income: 100000,
      saved: 10000,
      purchases: 40000,
      left: 62000,
    })
  })

  it('покупки из накоплений входят в траты только по переключателю', () => {
    expect(summarize(rows, [DEC], true).spent).toBe(68000)
    expect(summarize(rows, [DEC], true).left).toBe(22000)
  })

  it('корректировки не считаются ни доходом, ни тратой', () => {
    const s = summarize(rows, [DEC])
    expect(s.income).toBe(100000)
    expect(s.spent).toBe(28000)
  })

  it('суммирует несколько месяцев', () => {
    expect(summarize(rows, [DEC, NOV]).spent).toBe(36000)
  })
})

describe('breakdown', () => {
  it('группы с подкатегориями по убыванию', () => {
    const b = breakdown(rows, [DEC], cats)
    expect(b.map((g) => [g.name, g.total])).toEqual([
      ['Еда', 25000],
      ['Транспорт', 3000],
    ])
    expect(b[0].children.map((c) => [c.name, c.total])).toEqual([
      ['Продукты', 20000],
      ['Кофе', 5000],
    ])
  })

  it('неизвестная категория уходит в «Без категории»', () => {
    const b = breakdown([row(DEC, 'expense', 'gone', 700), row(DEC, 'expense', null, 300)], [DEC], cats)
    expect(b).toHaveLength(1)
    expect(b[0].id).toBe(NONE_ID)
    expect(b[0].total).toBe(1000)
  })

  it('покупки из накоплений отдельным куском только по переключателю', () => {
    expect(breakdown(rows, [DEC], cats).some((s) => s.id === PURCHASES_ID)).toBe(false)
    const withP = breakdown(rows, [DEC], cats, true)
    expect(withP.at(-1)).toMatchObject({ id: PURCHASES_ID, total: 40000 })
  })

  it('сумма кусков равна «Потрачено»', () => {
    const sum = breakdown(rows, [DEC, NOV], cats).reduce((a, s) => a + s.total, 0)
    expect(sum).toBe(summarize(rows, [DEC, NOV]).spent)
  })
})

describe('monthlySpent', () => {
  it('12 значений по месяцам года', () => {
    const v = monthlySpent(rows, 2026)
    expect(v).toHaveLength(12)
    expect(v[10]).toBe(8000)
    expect(v[11]).toBe(28000)
    expect(v[0]).toBe(0)
  })
})

describe('deltaPct', () => {
  it('считает изменение и не делит на ноль', () => {
    expect(deltaPct(150, 100)).toBe(50)
    expect(deltaPct(50, 100)).toBe(-50)
    expect(deltaPct(100, 0)).toBeNull()
  })
})
