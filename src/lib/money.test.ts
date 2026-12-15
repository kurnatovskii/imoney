import { describe, expect, it } from 'vitest'
import { baniToInput, formatMdl, parseMdl, progressPct } from './money'

describe('progressPct', () => {
  it('считает долю и ограничивает 0..100', () => {
    expect(progressPct(2500, 10000)).toBe(25)
    expect(progressPct(20000, 10000)).toBe(100)
    expect(progressPct(-500, 10000)).toBe(0)
  })

  it('без цели прогресса нет', () => {
    expect(progressPct(500, null)).toBe(0)
    expect(progressPct(500, 0)).toBe(0)
  })
})

describe('parseMdl', () => {
  it.each([
    ['0', 0],
    ['1', 100],
    ['12,5', 1250],
    ['12.50', 1250],
    ['0,05', 5],
    ['1 234,56', 123456],
    ['1 234', 123400],
    ['-20.05', -2005],
    ['  7  ', 700],
  ])('«%s» → %d бани', (input, expected) => {
    expect(parseMdl(input)).toBe(expected)
  })

  it.each(['', 'abc', '1.234', '1,2,3', '--5', '5-', '1e3', '.5', '99999999999999999'])(
    'отклоняет «%s»',
    (input) => {
      expect(parseMdl(input)).toBeNull()
    },
  )

  it('не даёт отрицательный ноль', () => {
    expect(Object.is(parseMdl('-0'), 0)).toBe(true)
  })

  it('всегда возвращает целое', () => {
    expect(Number.isInteger(parseMdl('19,99'))).toBe(true)
  })
})

describe('formatMdl', () => {
  it('форматирует с разрядами и копейками', () => {
    expect(formatMdl(123456)).toBe('1 234,56 L')
    expect(formatMdl(5)).toBe('0,05 L')
    expect(formatMdl(0)).toBe('0,00 L')
    expect(formatMdl(100000000)).toBe('1 000 000,00 L')
  })

  it('показывает минус', () => {
    expect(formatMdl(-2005)).toBe('−20,05 L')
  })
})

describe('baniToInput', () => {
  it('обратим с parseMdl', () => {
    for (const bani of [0, 5, 100, 1250, 123456, -2005]) {
      expect(parseMdl(baniToInput(bani))).toBe(bani)
    }
  })

  it('не пишет лишних нулей', () => {
    expect(baniToInput(100)).toBe('1')
    expect(baniToInput(1250)).toBe('12.50')
  })
})
