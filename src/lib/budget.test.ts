import { describe, expect, it } from 'vitest'
import { barPct, safeUrl, spentFor, statusOf } from './budget'

const cats = [
  { id: 'g', parent_id: null, name: 'Еда', icon: 'x' },
  { id: 'c', parent_id: 'g', name: 'Кофе', icon: 'x' },
  { id: 'o', parent_id: null, name: 'Дом', icon: 'x' },
]
const rows = [
  { month: '2026-12-01', type: 'expense', category_id: 'g', total_bani: 1000 },
  { month: '2026-12-01', type: 'expense', category_id: 'c', total_bani: 500 },
  { month: '2026-12-01', type: 'expense', category_id: 'o', total_bani: 7 },
  { month: '2026-12-01', type: 'income', category_id: 'g', total_bani: 99999 },
  { month: '2026-11-01', type: 'expense', category_id: 'g', total_bani: 300 },
]
const b = (category_id: string) => ({ id: '1', wallet_id: 'w', category_id, amount_bani: 0 })

describe('spentFor', () => {
  it('группа считает и подкатегории', () => expect(spentFor(b('g'), rows, cats, '2026-12-01')).toBe(1500))
  it('подкатегория только себя', () => expect(spentFor(b('c'), rows, cats, '2026-12-01')).toBe(500))
  it('игнорирует доходы и другие месяцы', () => expect(spentFor(b('g'), rows, cats, '2026-11-01')).toBe(300))
})

describe('statusOf', () => {
  it('границы', () => {
    expect(statusOf(7999, 10000)).toBe('ok')
    expect(statusOf(8000, 10000)).toBe('warning')
    expect(statusOf(10000, 10000)).toBe('warning')
    expect(statusOf(10001, 10000)).toBe('danger')
  })
  it('нулевой лимит', () => {
    expect(statusOf(0, 0)).toBe('ok')
    expect(statusOf(1, 0)).toBe('danger')
  })
})

describe('barPct', () => {
  it('ограничена 0..100', () => {
    expect(barPct(50, 100)).toBe(50)
    expect(barPct(500, 100)).toBe(100)
    expect(barPct(1, 0)).toBe(100)
  })
})

describe('safeUrl', () => {
  it('пропускает только http(s)', () => {
    expect(safeUrl('https://example.com/a')).toBe('https://example.com/a')
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('data:text/html,x')).toBeNull()
    expect(safeUrl('  ')).toBeNull()
    expect(safeUrl('не ссылка')).toBeNull()
  })
})
