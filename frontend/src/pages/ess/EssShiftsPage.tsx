import { useCallback, useEffect, useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { id } from 'date-fns/locale'
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Loader2,
  LogIn,
  LogOut,
  Moon,
} from 'lucide-react'
import { ShiftCalendar } from '../../components/ShiftCalendar'
import { useAuth } from '../../contexts/authContext'
import { api, getApiErrorMessage } from '../../lib/api'
import {
  formatClockInZone,
  formatFullDateInZone,
  formatTimeInZone,
  getCalendarRange,
  getTodayInZone,
  getZoneShortLabel,
  type CalendarViewMode,
} from '../../lib/dateTime'
import type { AttendanceLog, AttendanceStatus, ShiftAssignment } from '../../types/api'

const STATUS_BADGE: Record<AttendanceStatus, { label: string; className: string }> = {
  OnTime: { label: 'Tepat Waktu', className: 'bg-emerald-100 text-emerald-800' },
  Late: { label: 'Terlambat', className: 'bg-red-100 text-red-800' },
  Absent: { label: 'Tidak Hadir', className: 'bg-slate-200 text-slate-700' },
}

export function EssShiftsPage() {
  const { user } = useAuth()
  const timeZoneId = user?.timeZoneId ?? 'Asia/Jakarta'
  const zoneShort = getZoneShortLabel(timeZoneId)

  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const todayKey = useMemo(() => getTodayInZone(timeZoneId, nowMs), [timeZoneId, nowMs])

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month')
  const [anchorDate, setAnchorDate] = useState<string>(() => getTodayInZone(timeZoneId))
  const [shifts, setShifts] = useState<ShiftAssignment[]>([])
  const [logs, setLogs] = useState<AttendanceLog[]>([])
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null)
  const [clockInNote, setClockInNote] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const { from, to } = useMemo(
    () => getCalendarRange(anchorDate, viewMode),
    [anchorDate, viewMode],
  )

  const fetchPeriodData = useCallback(async (startDate: string, endDate: string) => {
    const [shiftsRes, logsRes] = await Promise.all([
      api.get<ShiftAssignment[]>('/api/ess/shifts', { params: { from: startDate, to: endDate } }),
      api.get<AttendanceLog[]>('/api/ess/attendance', { params: { from: startDate, to: endDate } }),
    ])
    setShifts(shiftsRes.data)
    setLogs(logsRes.data)
    return shiftsRes.data
  }, [])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      try {
        const [shiftsRes, logsRes] = await Promise.all([
          api.get<ShiftAssignment[]>('/api/ess/shifts', { params: { from, to } }),
          api.get<AttendanceLog[]>('/api/ess/attendance', { params: { from, to } }),
        ])
        if (cancelled) return
        setShifts(shiftsRes.data)
        setLogs(logsRes.data)

        setSelectedShiftId((prev) => {
          if (prev && shiftsRes.data.some((s) => s.id === prev)) return prev
          const todayShift = shiftsRes.data.find((s) => s.workDate === todayKey)
          return todayShift?.id ?? shiftsRes.data[0]?.id ?? null
        })
      } catch (err) {
        if (!cancelled) {
          setFeedback({ type: 'error', message: getApiErrorMessage(err) })
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [from, to, todayKey])

  const selectedShift = useMemo(
    () => shifts.find((s) => s.id === selectedShiftId) ?? null,
    [shifts, selectedShiftId],
  )

  const selectedLog = useMemo(
    () => logs.find((l) => l.shiftAssignmentId === selectedShift?.id) ?? null,
    [logs, selectedShift],
  )

  const handleClockIn = async () => {
    if (!selectedShift) return
    setFeedback(null)
    setIsSubmitting(true)
    try {
      const { data } = await api.post<AttendanceLog>('/api/ess/attendance/clock-in', {
        shiftAssignmentId: selectedShift.id,
        note: clockInNote.trim() ? clockInNote.trim() : null,
      })
      setClockInNote('')
      setFeedback({
        type: 'success',
        message:
          data.status === 'Late'
            ? `Clock-in tercatat pukul ${formatTimeInZone(data.clockInUtc, data.timeZoneId)} ${zoneShort} (Terlambat ${data.lateMinutes} menit).`
            : `Clock-in tercatat pukul ${formatTimeInZone(data.clockInUtc, data.timeZoneId)} ${zoneShort} (Tepat Waktu).`,
      })
      await fetchPeriodData(from, to)
    } catch (err) {
      setFeedback({ type: 'error', message: getApiErrorMessage(err) })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClockOut = async () => {
    if (!selectedShift) return
    setFeedback(null)
    setIsSubmitting(true)
    try {
      const { data } = await api.post<AttendanceLog>('/api/ess/attendance/clock-out', {
        shiftAssignmentId: selectedShift.id,
      })
      const clockOutLabel = data.clockOutUtc
        ? formatTimeInZone(data.clockOutUtc, data.timeZoneId)
        : '-'
      setFeedback({
        type: 'success',
        message:
          data.earlyLeaveMinutes > 0
            ? `Clock-out tercatat pukul ${clockOutLabel} ${zoneShort} (Pulang cepat ${data.earlyLeaveMinutes} menit).`
            : `Clock-out tercatat pukul ${clockOutLabel} ${zoneShort}. Terima kasih atas kerja kerasnya!`,
      })
      await fetchPeriodData(from, to)
    } catch (err) {
      setFeedback({ type: 'error', message: getApiErrorMessage(err) })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Jam Live Cabang */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Jadwal Shift &amp; Absensi Saya</h1>
          <p className="mt-1 text-sm text-slate-500">
            Klik jadwal pada kalender untuk melihat detail jam kerja dan melakukan Clock-In / Clock-Out.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          <Clock3 className="h-5 w-5 text-indigo-600" />
          <div>
            <p className="font-mono text-lg font-bold tracking-tight text-slate-900">
              {formatClockInZone(nowMs, timeZoneId)}{' '}
              <span className="text-xs font-semibold text-indigo-600">{zoneShort}</span>
            </p>
            <p className="text-xs text-slate-500">{formatFullDateInZone(nowMs, timeZoneId)}</p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Panel Aksi Absensi Shift Terpilih */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        {!selectedShift ? (
          <p className="text-sm text-slate-500">
            {isLoading
              ? 'Memuat jadwal shift...'
              : 'Belum ada jadwal shift pada periode ini. Pilih periode lain atau hubungi Admin HR.'}
          </p>
        ) : (
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                  {selectedShift.shiftCode}
                </span>
                <h2 className="text-lg font-bold text-slate-900">{selectedShift.shiftName}</h2>
                {selectedShift.isOvernight && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    <Moon className="h-3 w-3" /> Lintas Tengah Malam
                  </span>
                )}
                {selectedLog && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[selectedLog.status].className}`}
                  >
                    {STATUS_BADGE[selectedLog.status].label}
                    {selectedLog.lateMinutes > 0 ? ` (${selectedLog.lateMinutes} mnt)` : ''}
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-600">
                Tanggal Kerja:{' '}
                <strong>{format(parseISO(selectedShift.workDate), 'EEEE, dd MMMM yyyy', { locale: id })}</strong>
              </p>
              <p className="text-sm text-slate-600">
                Jam Kerja:{' '}
                <strong>
                  {formatTimeInZone(selectedShift.scheduledStartUtc, selectedShift.timeZoneId)} –{' '}
                  {formatTimeInZone(selectedShift.scheduledEndUtc, selectedShift.timeZoneId)}{' '}
                  {selectedShift.isOvernight ? '(+1 hari) ' : ''}
                  {zoneShort}
                </strong>{' '}
                <span className="text-slate-400">
                  · Toleransi telat {selectedShift.gracePeriodMinutes} menit
                </span>
              </p>
              {selectedShift.notes && (
                <p className="text-xs text-slate-500">Catatan HR: {selectedShift.notes}</p>
              )}
            </div>

            <div className="w-full max-w-md space-y-3 lg:w-auto lg:min-w-[320px]">
              {!selectedShift.hasClockedIn ? (
                <>
                  <input
                    type="text"
                    value={clockInNote}
                    onChange={(e) => setClockInNote(e.target.value)}
                    placeholder="Catatan clock-in opsional (mis. macet di tol)"
                    maxLength={300}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
                  />
                  <button
                    type="button"
                    onClick={handleClockIn}
                    disabled={isSubmitting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LogIn className="h-4 w-4" />
                    )}
                    Clock In Sekarang
                  </button>
                  <p className="text-[11px] text-slate-500">
                    Clock-in dibuka mulai 2 jam sebelum jadwal dimulai hingga jadwal berakhir.
                  </p>
                </>
              ) : !selectedShift.hasClockedOut ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    Clock-in:{' '}
                    <strong>
                      {selectedLog
                        ? `${formatTimeInZone(selectedLog.clockInUtc, selectedLog.timeZoneId)} ${zoneShort}`
                        : '-'}
                    </strong>
                    {selectedLog && selectedLog.lateMinutes > 0 && (
                      <span className="ml-2 text-red-600">
                        (Terlambat {selectedLog.lateMinutes} menit)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleClockOut}
                    disabled={isSubmitting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LogOut className="h-4 w-4" />
                    )}
                    Clock Out Sekarang
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-slate-700">
                  <div>
                    <p className="text-slate-500">Clock-In</p>
                    <p className="font-semibold text-slate-900">
                      {selectedLog
                        ? `${formatTimeInZone(selectedLog.clockInUtc, selectedLog.timeZoneId)} ${zoneShort}`
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Clock-Out</p>
                    <p className="font-semibold text-slate-900">
                      {selectedLog?.clockOutUtc
                        ? `${formatTimeInZone(selectedLog.clockOutUtc, selectedLog.timeZoneId)} ${zoneShort}`
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Terlambat</p>
                    <p className="font-semibold text-slate-900">
                      {selectedLog?.lateMinutes ?? 0} menit
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Pulang Cepat</p>
                    <p className="font-semibold text-slate-900">
                      {selectedLog?.earlyLeaveMinutes ?? 0} menit
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Kalender Interaktif */}
      <ShiftCalendar
        assignments={shifts}
        anchorDate={anchorDate}
        viewMode={viewMode}
        todayKey={todayKey}
        selectedAssignmentId={selectedShiftId}
        onAnchorDateChange={setAnchorDate}
        onViewModeChange={setViewMode}
        onSelectAssignment={(shift) => {
          setSelectedShiftId(shift.id)
          setFeedback(null)
        }}
      />

      {/* Riwayat Absensi */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Riwayat Absensi Periode Ini</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-6 py-3">Tanggal</th>
                <th className="px-6 py-3">Shift</th>
                <th className="px-6 py-3">Clock-In</th>
                <th className="px-6 py-3">Clock-Out</th>
                <th className="px-6 py-3">Telat</th>
                <th className="px-6 py-3">Pulang Cepat</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-500">
                    Belum ada catatan absensi pada rentang kalender yang ditampilkan.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const badge = STATUS_BADGE[log.status]
                  const logZone = getZoneShortLabel(log.timeZoneId)
                  return (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5 whitespace-nowrap font-medium text-slate-900">
                        {format(parseISO(log.workDate), 'dd MMM yyyy', { locale: id })}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-600">
                        {log.shiftName}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-700">
                        {formatTimeInZone(log.clockInUtc, log.timeZoneId)} {logZone}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-700">
                        {log.clockOutUtc
                          ? `${formatTimeInZone(log.clockOutUtc, log.timeZoneId)} ${logZone}`
                          : '—'}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-600">
                        {log.lateMinutes > 0 ? `${log.lateMinutes} mnt` : '0'}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-600">
                        {log.earlyLeaveMinutes > 0 ? `${log.earlyLeaveMinutes} mnt` : '0'}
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
