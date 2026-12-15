import { describe, expect, it } from 'vitest'
import { baniToCsv, csvEscape, neutralize, toCsv } from './csv'

describe('baniToCsv', () => {
  it('десятичная запятая и два знака', () => {
    expect(baniToCsv(1250)).toBe('12,50')
    expect(baniToCsv(5)).toBe('0,05')
    expect(baniToCsv(0)).toBe('0,00')
    expect(baniToCsv(-2005)).toBe('-20,05')
    expect(baniToCsv(123456789)).toBe('1234567,89')
  })
})

describe('csvEscape', () => {
  it('экранирует разделитель, кавычки и переводы строк', () => {
    expect(csvEscape('простой текст')).toBe('простой текст')
    expect(csvEscape('a;b')).toBe('"a;b"')
    expect(csvEscape('он сказал "да"')).toBe('"он сказал ""да"""')
    expect(csvEscape('строка1\nстрока2')).toBe('"строка1\nстрока2"')
  })
})

describe('neutralize', () => {
  it('не даёт тексту стать формулой', () => {
    expect(neutralize('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)")
    expect(neutralize('+7 777')).toBe("'+7 777")
    expect(neutralize('-кофе')).toBe("'-кофе")
    expect(neutralize('@cmd')).toBe("'@cmd")
    expect(neutralize('Кофе')).toBe('Кофе')
  })
})

describe('toCsv', () => {
  it('BOM, разделитель «;» и CRLF', () => {
    const csv = toCsv(['Дата', 'Сумма'], [['2026-12-01', '12,50']])
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv).toBe('﻿Дата;Сумма\r\n2026-12-01;12,50\r\n')
  })
})
