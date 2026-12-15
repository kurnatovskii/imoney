import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  IconChartPie,
  IconGift,
  IconHome,
  IconPlus,
  IconSettings,
  IconTargetArrow,
} from '@tabler/icons-react'
import './Layout.css'

const NAV = [
  { to: '/', label: 'Главная', Icon: IconHome, end: true },
  { to: '/reports', label: 'Отчёты', Icon: IconChartPie },
  { to: '/budgets', label: 'Бюджеты', Icon: IconTargetArrow },
  { to: '/wishes', label: 'Желания', Icon: IconGift },
  { to: '/settings', label: 'Настройки', Icon: IconSettings },
]

export default function Layout() {
  const onAdd = useLocation().pathname === '/add'
  return (
    <div className="shell">
      <nav className="nav" aria-label="Разделы">
        <div className="brand">iMoney</div>
        {NAV.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="nav-link">
            <Icon size={22} stroke={1.75} aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <main className="content">
        <Outlet />
      </main>
      {!onAdd && (
        <NavLink to="/add" className="fab">
          <IconPlus size={20} stroke={2.25} aria-hidden />
          Добавить
        </NavLink>
      )}
    </div>
  )
}
