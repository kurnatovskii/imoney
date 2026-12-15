// Столбики по месяцам на SVG. Каждый столбик доступен с клавиатуры и открывает свой месяц.

const W = 288
const H = 120
const BASE = 100
const STEP = W / 12

export default function BarsChart({
  values,
  labels,
  ariaLabels,
  activeIndex,
  onSelect,
}: {
  values: number[]
  labels: string[]
  ariaLabels: string[]
  activeIndex: number
  onSelect: (i: number) => void
}) {
  const max = Math.max(...values, 1)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="bars" role="group" aria-label="Траты по месяцам">
      <line x1="0" x2={W} y1={BASE} y2={BASE} stroke="var(--border)" />
      {values.map((v, i) => {
        const h = v > 0 ? Math.max(3, (v / max) * 88) : 0
        const x = i * STEP + 4
        return (
          <g
            key={i}
            role="button"
            tabIndex={0}
            aria-label={ariaLabels[i]}
            className="bar-col"
            onClick={() => onSelect(i)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelect(i)
              }
            }}
          >
            <rect x={i * STEP} y="0" width={STEP} height={H} fill="transparent" />
            <rect
              x={x}
              y={BASE - h}
              width={STEP - 8}
              height={h}
              rx="3"
              fill={i === activeIndex ? 'var(--accent)' : 'var(--accent-soft)'}
            />
            <text x={x + (STEP - 8) / 2} y="114" textAnchor="middle" fontSize="9" fill="var(--text-2)">
              {labels[i]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
