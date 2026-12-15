// Кольцевая диаграмма на SVG без библиотек. Окружность радиуса 15.9155 имеет длину 100,
// поэтому доля в процентах прямо равна длине дуги.

export const chartColor = (i: number) => `var(--chart-${(i % 8) + 1})`

type Item = { id: string; total: number }

export default function Donut({
  items,
  center,
  caption,
  ariaLabel,
}: {
  items: Item[]
  center: string
  caption: string
  ariaLabel: string
}) {
  const sum = items.reduce((a, i) => a + i.total, 0)
  let acc = 0
  return (
    <svg viewBox="0 0 42 42" className="donut" role="img" aria-label={ariaLabel}>
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="var(--bg)" strokeWidth="6" />
      {sum > 0 &&
        items.map((it, i) => {
          const pct = (it.total / sum) * 100
          const el = (
            <circle
              key={it.id}
              cx="21"
              cy="21"
              r="15.9155"
              fill="none"
              stroke={chartColor(i)}
              strokeWidth="6"
              strokeDasharray={`${pct} ${100 - pct}`}
              strokeDashoffset={25 - acc}
            />
          )
          acc += pct
          return el
        })}
      <text x="21" y="21.5" textAnchor="middle" className="donut-main">
        {center}
      </text>
      <text x="21" y="26" textAnchor="middle" className="donut-sub">
        {caption}
      </text>
    </svg>
  )
}
