// CSV для русского Excel: разделитель «;», десятичная запятая, UTF-8 с BOM.

/** Бани → «12,50» (со знаком минус, если отрицательные). */
export function baniToCsv(bani: number): string {
  const sign = bani < 0 ? '-' : ''
  const abs = Math.abs(bani)
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`
}

/** Защита от формул: текст, начинающийся с = + - @, Excel выполнил бы как формулу. */
export function neutralize(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
}

export function csvEscape(value: string): string {
  return /[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function toCsv(header: string[], rows: string[][]): string {
  const lines = [header, ...rows].map((r) => r.map(csvEscape).join(';'))
  return '﻿' + lines.join('\r\n') + '\r\n'
}
