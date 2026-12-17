import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthProvider'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AppLayout } from './components/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { EssLeavesPage } from './pages/ess/EssLeavesPage'
import { PlaceholderPage } from './pages/PlaceholderPage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* Portal Karyawan (bisa diakses Employee maupun AdminHR) */}
          <Route element={<ProtectedRoute allowedRoles={['Employee', 'AdminHR']} />}>
            <Route element={<AppLayout />}>
              <Route path="/ess/leaves" element={<EssLeavesPage />} />
              <Route
                path="/ess/shifts"
                element={
                  <PlaceholderPage
                    title="Jadwal Shift Saya & Absensi"
                    description="Kalender jadwal shift mingguan/bulanan interaktif serta tombol clock-in/clock-out akan dibangun pada Fase 6."
                  />
                }
              />
            </Route>
          </Route>

          {/* Khusus Admin HR */}
          <Route element={<ProtectedRoute allowedRoles={['AdminHR']} />}>
            <Route element={<AppLayout />}>
              <Route
                path="/admin/overview"
                element={
                  <PlaceholderPage
                    title="Ringkasan Dasbor Admin HR"
                    description="Rekap kehadiran, daftar keterlambatan lintas cabang (WIB/WITA), dan metrik cuti pending akan dibangun pada Fase 6."
                  />
                }
              />
              <Route
                path="/admin/shifts"
                element={
                  <PlaceholderPage
                    title="Kelola Jadwal Shift"
                    description="Kalender penjadwalan shift mingguan/bulanan untuk HR beserta deteksi bentrok live akan dibangun pada Fase 6."
                  />
                }
              />
              <Route
                path="/admin/leaves"
                element={
                  <PlaceholderPage
                    title="Approval Pengajuan Cuti"
                    description="Daftar pengajuan cuti karyawan dengan tombol Setujui/Tolak dan catatan HR akan dibangun pada Fase 6."
                  />
                }
              />
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
