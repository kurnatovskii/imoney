// Заглушки экранов шага 1. Содержимое появится в шагах 3–8 (docs/architecture.md).

function Stub({ title, note }: { title: string; note: string }) {
  return (
    <div className="stack">
      <h1>{title}</h1>
      <div className="card muted">{note}</div>
    </div>
  )
}

const SWATCHES = [
  ['accent', 'Акцент'],
  ['accent-soft', 'Светлый акцент'],
  ['income', 'Доход'],
  ['warning', 'Предупреждение'],
  ['danger', 'Перерасход'],
] as const

export function HomePage() {
  return (
    <div className="stack">
      <h1>Главная</h1>
      <div className="card muted">Остатки и сводка появятся на шаге 5.</div>
      <div className="card">
        <h2>Палитра «Индиго и мята»</h2>
        <div className="swatches">
          {SWATCHES.map(([token, label]) => (
            <div key={token} className="swatch">
              <span style={{ background: `var(--${token})` }} />
              {label}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export const ReportsPage = () => (
  <Stub title="Отчёты" note="Месячный и годовой отчёты: шаг 7." />
)
export const BudgetsPage = () => (
  <Stub title="Бюджеты" note="Лимиты по категориям: шаг 8." />
)
export const WishesPage = () => (
  <Stub title="Желания" note="Накопления, цели и доска желаний: шаги 6 и 8." />
)
export const AddPage = () => (
  <Stub title="Добавить" note="Ввод трат и доходов: шаг 4." />
)
