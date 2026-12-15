// Деньги везде хранятся целым числом бани (1 лей = 100 бани), без дробных чисел.

/** Разбирает ввод пользователя («1234», «1 234,5», «-20.05») в бани. Некорректный ввод даёт null. */
export function parseMdl(input: string): number | null {
  const s = input.trim().replace(/[\s ]/g, '').replace(',', '.')
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(s)
  if (!m) return null
  const bani = Number(m[2]) * 100 + Number((m[3] ?? '').padEnd(2, '0'))
  if (!Number.isSafeInteger(bani)) return null
  return m[1] && bani ? -bani : bani
}

/** Красивый вывод: 123456 → «1 234,56 L». */
export function formatMdl(bani: number): string {
  const sign = bani < 0 ? '−' : ''
  const abs = Math.abs(bani)
  const lei = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${lei},${String(abs % 100).padStart(2, '0')} L`
}

/** Прогресс копления в процентах, 0..100. Без цели или при нулевой цели — 0. */
export function progressPct(savedBani: number, targetBani: number | null): number {
  if (!targetBani || targetBani <= 0) return 0
  return Math.max(0, Math.min(100, (savedBani / targetBani) * 100))
}

/** Значение для поля ввода: 123450 → «1234.5», 100 → «1». */
export function baniToInput(bani: number): string {
  const sign = bani < 0 ? '-' : ''
  const abs = Math.abs(bani)
  const cents = abs % 100
  const lei = Math.floor(abs / 100)
  return cents === 0 ? `${sign}${lei}` : `${sign}${lei}.${String(cents).padStart(2, '0')}`
}
