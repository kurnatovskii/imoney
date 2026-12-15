import { describe, expect, it } from 'vitest'
import { monthStartInput, toDateInput } from './date'

describe('monthStartInput', () => {
  it('возвращает первое число месяца', () => {
    expect(monthStartInput(new Date(2026, 11, 15))).toBe('2026-12-01')
    expect(monthStartInput(new Date(2026, 0, 31, 23, 59))).toBe('2026-01-01')
  })
})

describe('toDateInput', () => {
  it('дополняет месяц и день нулями', () => {
    expect(toDateInput(new Date(2026, 11, 5))).toBe('2026-12-05')
    expect(toDateInput(new Date(2026, 0, 1))).toBe('2026-01-01')
  })

  it('берёт местный день, а не UTC, даже поздно вечером', () => {
    expect(toDateInput(new Date(2026, 0, 31, 23, 59))).toBe('2026-01-31')
    expect(toDateInput(new Date(2026, 5, 1, 0, 5))).toBe('2026-06-01')
  })
})
