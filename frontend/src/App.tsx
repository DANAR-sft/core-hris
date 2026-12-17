import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthProvider'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AppLayout } from './components/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { EssLeavesPage } from './pages/ess/EssLeavesPage'
import { EssShiftsPage } from './pages/ess/EssShiftsPage'
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage'
import { AdminShiftsPage } from './pages/admin/AdminShiftsPage'
import { AdminLeavesPage } from './pages/admin/AdminLeavesPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* Portal Karyawan (bisa diakses Employee maupun AdminHR) */}
          <Route element={<ProtectedRoute allowedRoles={['Employee', 'AdminHR']} />}>
            <Route element={<AppLayout />}>
              <Route path="/ess/shifts" element={<EssShiftsPage />} />
              <Route path="/ess/leaves" element={<EssLeavesPage />} />
            </Route>
          </Route>

          {/* Khusus Admin HR */}
          <Route element={<ProtectedRoute allowedRoles={['AdminHR']} />}>
            <Route element={<AppLayout />}>
              <Route path="/admin/overview" element={<AdminOverviewPage />} />
              <Route path="/admin/shifts" element={<AdminShiftsPage />} />
              <Route path="/admin/leaves" element={<AdminLeavesPage />} />
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
