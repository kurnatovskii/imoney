/** Первый день месяца этой даты в формате YYYY-MM-DD. */
export function monthStartInput(d: Date = new Date()): string {
  return toDateInput(new Date(d.getFullYear(), d.getMonth(), 1))
}

/** Дата в формате YYYY-MM-DD по местному времени (toISOString сдвигает день по UTC). */
export function toDateInput(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
