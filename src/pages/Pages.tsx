// Заглушки экранов, которых ещё нет. Содержимое появится в шагах 3–8 (docs/architecture.md).

function Stub({ title, note }: { title: string; note: string }) {
  return (
    <div className="stack">
      <h1>{title}</h1>
      <div className="card muted">{note}</div>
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
