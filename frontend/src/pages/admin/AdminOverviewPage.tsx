import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { endOfMonth, format, parseISO, startOfMonth } from 'date-fns'
import { id } from 'date-fns/locale'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Globe2,
  Loader2,
} from 'lucide-react'
import { api, getApiErrorMessage } from '../../lib/api'
import {
  formatClockInZone,
  formatMinutesAsHours,
  formatTimeInZone,
  formatUtcTime,
  getZoneShortLabel,
} from '../../lib/dateTime'
import type {
  AttendanceLog,
  AttendanceStatus,
  BranchLookup,
  LeaveRequestItem,
  ShiftAssignment,
} from '../../types/api'

const STATUS_BADGE: Record<AttendanceStatus, { label: string; className: string }> = {
  OnTime: { label: 'Tepat Waktu', className: 'bg-emerald-100 text-emerald-800' },
  Late: { label: 'Terlambat', className: 'bg-red-100 text-red-800' },
  Absent: { label: 'Tidak Hadir', className: 'bg-slate-200 text-slate-700' },
}

export function AdminOverviewPage() {
  const defaultFrom = useMemo(() => format(startOfMonth(new Date()), 'yyyy-MM-dd'), [])
  const defaultTo = useMemo(() => format(endOfMonth(new Date()), 'yyyy-MM-dd'), [])

  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const [branches, setBranches] = useState<BranchLookup[]>([])
  const [from, setFrom] = useState(defaultFrom)
  const [to, setTo] = useState(defaultTo)
  const [branchId, setBranchId] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | AttendanceStatus>('')

  const [logs, setLogs] = useState<AttendanceLog[]>([])
  const [shiftsCount, setShiftsCount] = useState(0)
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .get<BranchLookup[]>('/api/admin/reference/branches')
      .then((res) => {
        if (!cancelled) setBranches(res.data)
      })
      .catch(() => {
        // Error detail ditangani oleh fetch utama di bawah
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!from || !to || to < from) return
    let cancelled = false

    async function loadOverview() {
      setIsLoading(true)
      setError(null)
      try {
        const attendanceParams: Record<string, string> = { from, to }
        if (branchId) attendanceParams.branchId = branchId
        if (statusFilter) attendanceParams.status = statusFilter

        const shiftParams: Record<string, string> = { from, to }
        if (branchId) shiftParams.branchId = branchId

        const leaveParams: Record<string, string> = { status: 'Pending' }
        if (branchId) leaveParams.branchId = branchId

        const [logsRes, shiftsRes, leavesRes] = await Promise.all([
          api.get<AttendanceLog[]>('/api/admin/attendance', { params: attendanceParams }),
          api.get<ShiftAssignment[]>('/api/admin/shifts/assignments', { params: shiftParams }),
          api.get<LeaveRequestItem[]>('/api/admin/leaves/requests', { params: leaveParams }),
        ])

        if (cancelled) return
        setLogs(logsRes.data)
        setShiftsCount(shiftsRes.data.length)
        setPendingLeavesCount(leavesRes.data.length)
      } catch (err) {
        if (!cancelled) setError(getApiErrorMessage(err))
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadOverview()
    return () => {
      cancelled = true
    }
  }, [from, to, branchId, statusFilter])

  const summary = useMemo(() => {
    let onTime = 0
    let late = 0
    let totalLateMinutes = 0

    for (const log of logs) {
      if (log.status === 'OnTime') onTime += 1
      if (log.status === 'Late') {
        late += 1
        totalLateMinutes += log.lateMinutes
      }
    }

    return { onTime, late, totalLateMinutes }
  }, [logs])

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ringkasan Admin HR</h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantau jadwal shift, keterlambatan lintas zona waktu cabang, dan antrean persetujuan cuti.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-xs">
            <Globe2 className="h-4 w-4 text-sky-600" />
            <span className="text-slate-500">Jakarta</span>
            <span className="font-mono font-bold text-slate-900">
              {formatClockInZone(nowMs, 'Asia/Jakarta')}
            </span>
            <span className="font-semibold text-sky-700">WIB</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-xs">
            <Globe2 className="h-4 w-4 text-indigo-600" />
            <span className="text-slate-500">Makassar</span>
            <span className="font-mono font-bold text-slate-900">
              {formatClockInZone(nowMs, 'Asia/Makassar')}
            </span>
            <span className="font-semibold text-indigo-700">WITA</span>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/admin/leaves"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-amber-300"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Cuti Pending</span>
            <ClipboardList className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-slate-900">{pendingLeavesCount}</p>
          <p className="mt-1 text-xs text-amber-700">Klik untuk meninjau →</p>
        </Link>

        <Link
          to="/admin/shifts"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Jadwal Shift</span>
            <CalendarDays className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-slate-900">{shiftsCount}</p>
          <p className="mt-1 text-xs text-slate-500">Pada rentang tanggal terpilih</p>
        </Link>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Tepat Waktu</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-emerald-700">{summary.onTime}</p>
          <p className="mt-1 text-xs text-slate-500">Catatan hadir sesuai toleransi</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Terlambat</span>
            <Clock3 className="h-4 w-4 text-red-500" />
          </div>
          <p className="mt-2.5 text-3xl font-bold text-red-600">{summary.late}</p>
          <p className="mt-1 text-xs text-slate-500">
            Total telat: {formatMinutesAsHours(summary.totalLateMinutes)}
          </p>
        </div>
      </div>

      {/* Filter Monitor Absensi */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="overviewFrom" className="mb-1 block text-xs font-semibold text-slate-600">
              Dari Tanggal
            </label>
            <input
              id="overviewFrom"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label htmlFor="overviewTo" className="mb-1 block text-xs font-semibold text-slate-600">
              Sampai Tanggal
            </label>
            <input
              id="overviewTo"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
          <div>
            <label htmlFor="overviewBranch" className="mb-1 block text-xs font-semibold text-slate-600">
              Cabang
            </label>
            <select
              id="overviewBranch"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">Semua Cabang</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name} ({getZoneShortLabel(branch.timeZoneId)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="overviewStatus" className="mb-1 block text-xs font-semibold text-slate-600">
              Status Kehadiran
            </label>
            <select
              id="overviewStatus"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as '' | AttendanceStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">Semua Status</option>
              <option value="OnTime">Tepat Waktu</option>
              <option value="Late">Terlambat</option>
            </select>
          </div>
        </div>
        {to < from && (
          <p className="mt-2 text-xs text-red-600">
            Tanggal akhir tidak boleh lebih awal dari tanggal awal.
          </p>
        )}
      </section>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabel Monitor Absensi Lintas Zona Waktu */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Monitor Absensi Karyawan</h2>
          {isLoading && <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-6 py-3">Karyawan</th>
                <th className="px-6 py-3">Zona</th>
                <th className="px-6 py-3">Tanggal &amp; Shift</th>
                <th className="px-6 py-3">Clock-In</th>
                <th className="px-6 py-3">Clock-Out</th>
                <th className="px-6 py-3">Telat</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                    Tidak ada catatan absensi yang cocok dengan filter ini.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const zoneShort = getZoneShortLabel(log.timeZoneId)
                  const badge = STATUS_BADGE[log.status]
                  return (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5">
                        <p className="font-medium text-slate-900">{log.employeeName}</p>
                        {log.clockInNote && (
                          <p className="text-xs text-slate-400">Catatan: {log.clockInNote}</p>
                        )}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          {zoneShort}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-600">
                        <p className="font-medium text-slate-800">
                          {format(parseISO(log.workDate), 'dd MMM yyyy', { locale: id })}
                        </p>
                        <p className="text-xs text-slate-500">{log.shiftName}</p>
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        <p className="font-medium text-slate-900">
                          {formatTimeInZone(log.clockInUtc, log.timeZoneId)} {zoneShort}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatUtcTime(log.clockInUtc)} UTC
                        </p>
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        {log.clockOutUtc ? (
                          <>
                            <p className="font-medium text-slate-900">
                              {formatTimeInZone(log.clockOutUtc, log.timeZoneId)} {zoneShort}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {formatUtcTime(log.clockOutUtc)} UTC
                            </p>
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-600">
                        {log.lateMinutes > 0 ? (
                          <span className="font-semibold text-red-600">{log.lateMinutes} mnt</span>
                        ) : (
                          '0 mnt'
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
