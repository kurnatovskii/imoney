import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import Layout from './components/Layout'
import LoginPage from './pages/Login'
import { ToastProvider } from './components/Toast'
import AddPage from './pages/Add'
import HomePage from './pages/Home'
import { BudgetsPage } from './pages/Pages'
import ReportsPage from './pages/Reports'
import ExportPage from './pages/Export'
import WishesPage from './pages/Savings'
import SettingsPage from './pages/Settings'
import WalletsPage from './pages/Wallets'
import CategoriesPage from './pages/Categories'

function Gate() {
  const auth = useAuth()
  // Пока сессия читается из хранилища, ничего не рисуем: без мигания формы входа.
  if (auth.status === 'loading') return null
  if (auth.status !== 'ready') return <LoginPage />
  return (
    <ToastProvider>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="budgets" element={<BudgetsPage />} />
        <Route path="wishes" element={<WishesPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="settings/wallets" element={<WalletsPage />} />
        <Route path="settings/categories" element={<CategoriesPage />} />
        <Route path="settings/export" element={<ExportPage />} />
        <Route path="add" element={<AddPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </ToastProvider>
  )
}

// HashRouter: на GitHub Pages нет серверного фолбэка для глубоких ссылок,
// а в PWA с экрана «Домой» адрес вида /#/reports открывается без 404.
export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Gate />
      </HashRouter>
    </AuthProvider>
  )
}
