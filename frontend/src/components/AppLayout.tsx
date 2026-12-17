import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { CalendarDays, ClipboardList, Clock3, FileSpreadsheet, LogOut, ShieldCheck, UserCircle2 } from 'lucide-react'
import { useAuth } from '../contexts/authContext'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive
      ? 'bg-indigo-600 text-white shadow-sm'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

export function AppLayout() {
  const { user, isAdmin, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 md:flex-row">
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white p-4 md:w-64 md:border-r md:border-b-0">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Clock3 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Core HRIS</p>
            <p className="text-xs text-slate-500">Shift, Absensi &amp; Cuti</p>
          </div>
        </div>

        <nav className="flex-1 space-y-6">
          <div>
            <p className="mb-2 px-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Portal Karyawan
            </p>
            <div className="space-y-1">
              <NavLink to="/ess/shifts" className={navLinkClass}>
                <CalendarDays className="h-4 w-4" />
                Jadwal Shift Saya
              </NavLink>
              <NavLink to="/ess/leaves" className={navLinkClass}>
                <FileSpreadsheet className="h-4 w-4" />
                Pengajuan Cuti &amp; Izin
              </NavLink>
            </div>
          </div>

          {isAdmin && (
            <div>
              <p className="mb-2 px-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Admin HR
              </p>
              <div className="space-y-1">
                <NavLink to="/admin/overview" className={navLinkClass}>
                  <ShieldCheck className="h-4 w-4" />
                  Ringkasan HR
                </NavLink>
                <NavLink to="/admin/shifts" className={navLinkClass}>
                  <CalendarDays className="h-4 w-4" />
                  Kelola Jadwal Shift
                </NavLink>
                <NavLink to="/admin/leaves" className={navLinkClass}>
                  <ClipboardList className="h-4 w-4" />
                  Approval Cuti
                </NavLink>
              </div>
            </div>
          )}
        </nav>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <div className="mb-3 flex items-start gap-2.5 px-2">
            <UserCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user?.fullName}</p>
              <p className="truncate text-xs text-slate-500">
                {user?.role} · {user?.branchName}
              </p>
              <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                {user?.timeZoneId}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Keluar
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 md:p-8">
        <div className="mx-auto max-w-5xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
