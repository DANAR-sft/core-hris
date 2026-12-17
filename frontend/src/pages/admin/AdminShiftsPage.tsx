import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { format, parseISO } from 'date-fns'
import { id } from 'date-fns/locale'
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Moon,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { ShiftCalendar } from '../../components/ShiftCalendar'
import { api, getApiErrorMessage } from '../../lib/api'
import {
  formatTimeInZone,
  formatTimeOnly,
  getCalendarRange,
  getTodayInZone,
  getZoneShortLabel,
  normalizeTimeForApi,
  type CalendarViewMode,
} from '../../lib/dateTime'
import type {
  BranchLookup,
  EmployeeLookup,
  ShiftAssignment,
  ShiftTemplate,
} from '../../types/api'

export function AdminShiftsPage() {
  const todayKey = useMemo(() => getTodayInZone('Asia/Jakarta'), [])

  const [viewMode, setViewMode] = useState<CalendarViewMode>('month')
  const [anchorDate, setAnchorDate] = useState(todayKey)
  const [filterBranchId, setFilterBranchId] = useState('')
  const [filterEmployeeId, setFilterEmployeeId] = useState('')

  const [branches, setBranches] = useState<BranchLookup[]>([])
  const [employees, setEmployees] = useState<EmployeeLookup[]>([])
  const [templates, setTemplates] = useState<ShiftTemplate[]>([])
  const [assignments, setAssignments] = useState<ShiftAssignment[]>([])

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null)
  const [isLoadingMeta, setIsLoadingMeta] = useState(true)
  const [isLoadingShifts, setIsLoadingShifts] = useState(false)

  // State Form Assign Shift
  const [assignEmployeeId, setAssignEmployeeId] = useState('')
  const [assignTemplateId, setAssignTemplateId] = useState('')
  const [assignDate, setAssignDate] = useState(todayKey)
  const [assignNotes, setAssignNotes] = useState('')
  const [isAssigning, setIsAssigning] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // State Modal Tambah Template Shift
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false)
  const [tplBranchId, setTplBranchId] = useState('')
  const [tplCode, setTplCode] = useState('')
  const [tplName, setTplName] = useState('')
  const [tplStart, setTplStart] = useState('05:00')
  const [tplEnd, setTplEnd] = useState('13:00')
  const [tplGrace, setTplGrace] = useState('15')
  const [tplError, setTplError] = useState<string | null>(null)
  const [isSavingTemplate, setIsSavingTemplate] = useState(false)

  const { from, to } = useMemo(
    () => getCalendarRange(anchorDate, viewMode),
    [anchorDate, viewMode],
  )

  const fetchAssignments = useCallback(
    async (startDate: string, endDate: string, bId: string, eId: string) => {
      const params: Record<string, string> = { from: startDate, to: endDate }
      if (bId) params.branchId = bId
      if (eId) params.employeeId = eId
      const { data } = await api.get<ShiftAssignment[]>('/api/admin/shifts/assignments', { params })
      setAssignments(data)
    },
    [],
  )

  useEffect(() => {
    let cancelled = false

    async function loadMeta() {
      setIsLoadingMeta(true)
      try {
        const [branchRes, empRes, tplRes] = await Promise.all([
          api.get<BranchLookup[]>('/api/admin/reference/branches'),
          api.get<EmployeeLookup[]>('/api/admin/reference/employees'),
          api.get<ShiftTemplate[]>('/api/admin/shifts/templates'),
        ])
        if (cancelled) return

        setBranches(branchRes.data)
        setEmployees(empRes.data)
        setTemplates(tplRes.data)

        if (branchRes.data.length > 0) {
          setTplBranchId(branchRes.data[0].id)
        }
        const firstEmployee = empRes.data[0]
        if (firstEmployee) {
          setAssignEmployeeId(firstEmployee.id)
          const firstMatch = tplRes.data.find((t) => t.branchId === firstEmployee.branchId)
          setAssignTemplateId(firstMatch?.id ?? '')
        }
      } catch (err) {
        if (!cancelled) setFeedback({ type: 'error', message: getApiErrorMessage(err) })
      } finally {
        if (!cancelled) setIsLoadingMeta(false)
      }
    }

    void loadMeta()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadShifts() {
      setIsLoadingShifts(true)
      try {
        const params: Record<string, string> = { from, to }
        if (filterBranchId) params.branchId = filterBranchId
        if (filterEmployeeId) params.employeeId = filterEmployeeId
        const { data } = await api.get<ShiftAssignment[]>('/api/admin/shifts/assignments', { params })
        if (!cancelled) setAssignments(data)
      } catch (err) {
        if (!cancelled) setFeedback({ type: 'error', message: getApiErrorMessage(err) })
      } finally {
        if (!cancelled) setIsLoadingShifts(false)
      }
    }

    void loadShifts()
    return () => {
      cancelled = true
    }
  }, [from, to, filterBranchId, filterEmployeeId])

  const filteredEmployeesForSelect = useMemo(
    () => (filterBranchId ? employees.filter((e) => e.branchId === filterBranchId) : employees),
    [employees, filterBranchId],
  )

  const assignEmployee = useMemo(
    () => employees.find((e) => e.id === assignEmployeeId) ?? null,
    [employees, assignEmployeeId],
  )

  const branchTemplatesForAssign = useMemo(
    () =>
      assignEmployee
        ? templates.filter((t) => t.branchId === assignEmployee.branchId && t.isActive)
        : [],
    [templates, assignEmployee],
  )

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.id === selectedAssignmentId) ?? null,
    [assignments, selectedAssignmentId],
  )

  const isTplOvernightPreview = tplStart && tplEnd && tplEnd <= tplStart

  const handleAssignEmployeeChange = (employeeId: string) => {
    setAssignEmployeeId(employeeId)
    const emp = employees.find((e) => e.id === employeeId)
    if (!emp) {
      setAssignTemplateId('')
      return
    }
    const firstTemplate = templates.find((t) => t.branchId === emp.branchId && t.isActive)
    setAssignTemplateId(firstTemplate?.id ?? '')
  }

  const handleAssignSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!assignEmployeeId || !assignTemplateId || !assignDate) {
      setFeedback({ type: 'error', message: 'Karyawan, template shift, dan tanggal wajib dipilih.' })
      return
    }

    setFeedback(null)
    setIsAssigning(true)
    try {
      const { data } = await api.post<ShiftAssignment>('/api/admin/shifts/assignments', {
        employeeId: assignEmployeeId,
        shiftTemplateId: assignTemplateId,
        workDate: assignDate,
        notes: assignNotes.trim() ? assignNotes.trim() : null,
      })

      setAssignNotes('')
      setSelectedAssignmentId(data.id)
      setFeedback({
        type: 'success',
        message: `Jadwal ${data.shiftName} untuk ${data.employeeName} (${data.workDate}) berhasil ditambahkan.`,
      })
      await fetchAssignments(from, to, filterBranchId, filterEmployeeId)
    } catch (err) {
      setFeedback({ type: 'error', message: getApiErrorMessage(err) })
    } finally {
      setIsAssigning(false)
    }
  }

  const handleDeleteAssignment = async () => {
    if (!selectedAssignment) return
    setFeedback(null)
    setIsDeleting(true)
    try {
      await api.delete(`/api/admin/shifts/assignments/${selectedAssignment.id}`)
      setSelectedAssignmentId(null)
      setFeedback({
        type: 'success',
        message: `Jadwal ${selectedAssignment.shiftName} milik ${selectedAssignment.employeeName} berhasil dihapus.`,
      })
      await fetchAssignments(from, to, filterBranchId, filterEmployeeId)
    } catch (err) {
      setFeedback({ type: 'error', message: getApiErrorMessage(err) })
    } finally {
      setIsDeleting(false)
    }
  }

  const handleCreateTemplate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setTplError(null)
    setIsSavingTemplate(true)
    try {
      const { data } = await api.post<ShiftTemplate>('/api/admin/shifts/templates', {
        branchId: tplBranchId,
        code: tplCode.trim().toUpperCase(),
        name: tplName.trim(),
        startTime: normalizeTimeForApi(tplStart),
        endTime: normalizeTimeForApi(tplEnd),
        gracePeriodMinutes: Number(tplGrace),
      })

      setTemplates((prev) => [...prev, data])
      if (assignEmployee?.branchId === data.branchId) {
        setAssignTemplateId(data.id)
      }
      setTplCode('')
      setTplName('')
      setIsTemplateModalOpen(false)
      setFeedback({
        type: 'success',
        message: `Template shift '${data.name}' (${data.code}) berhasil dibuat di cabang ${data.branchName}.`,
      })
    } catch (err) {
      setTplError(getApiErrorMessage(err))
    } finally {
      setIsSavingTemplate(false)
    }
  }

  if (isLoadingMeta) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" />
        Memuat data cabang, karyawan, dan template shift...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kelola Jadwal Shift</h1>
          <p className="mt-1 text-sm text-slate-500">
            Klik tanggal pada kalender untuk mengisi tanggal kerja, dan uji deteksi bentrok lintas tengah malam.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setTplError(null)
            setIsTemplateModalOpen(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
        >
          <Plus className="h-4 w-4" />
          Template Shift Baru
        </button>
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

      {/* Form Assign Shift */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3.5 text-base font-semibold text-slate-900">Tambahkan Jadwal Shift</h2>
        <form onSubmit={handleAssignSubmit} className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="assignEmployee" className="mb-1 block text-xs font-semibold text-slate-600">
              Karyawan
            </label>
            <select
              id="assignEmployee"
              value={assignEmployeeId}
              onChange={(e) => handleAssignEmployeeChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({getZoneShortLabel(emp.timeZoneId)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="assignTemplate" className="mb-1 block text-xs font-semibold text-slate-600">
              Template Shift ({assignEmployee ? getZoneShortLabel(assignEmployee.timeZoneId) : '-'})
            </label>
            <select
              id="assignTemplate"
              value={assignTemplateId}
              onChange={(e) => setAssignTemplateId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            >
              {branchTemplatesForAssign.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} ({formatTimeOnly(tpl.startTime)}–{formatTimeOnly(tpl.endTime)}
                  {tpl.isOvernight ? ' +1' : ''})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="assignDate" className="mb-1 block text-xs font-semibold text-slate-600">
              Tanggal Mulai Kerja
            </label>
            <input
              id="assignDate"
              type="date"
              value={assignDate}
              onChange={(e) => setAssignDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="assignNotes" className="mb-1 block text-xs font-semibold text-slate-600">
              Catatan (opsional)
            </label>
            <input
              id="assignNotes"
              type="text"
              value={assignNotes}
              onChange={(e) => setAssignNotes(e.target.value)}
              placeholder="Mis. backup lembur"
              maxLength={300}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isAssigning || !assignTemplateId}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {isAssigning && <Loader2 className="h-4 w-4 animate-spin" />}
              Assign Shift
            </button>
          </div>
        </form>
      </section>

      {/* Filter Kalender */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterBranchId}
            onChange={(e) => {
              setFilterBranchId(e.target.value)
              setFilterEmployeeId('')
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-600"
          >
            <option value="">Semua Cabang</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name} ({getZoneShortLabel(branch.timeZoneId)})
              </option>
            ))}
          </select>

          <select
            value={filterEmployeeId}
            onChange={(e) => setFilterEmployeeId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-600"
          >
            <option value="">Semua Karyawan</option>
            {filteredEmployeesForSelect.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName}
              </option>
            ))}
          </select>
        </div>

        {isLoadingShifts && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Menyegarkan kalender...
          </span>
        )}
      </div>

      {/* Kalender Interaktif HR */}
      <ShiftCalendar
        assignments={assignments}
        anchorDate={anchorDate}
        viewMode={viewMode}
        todayKey={todayKey}
        showEmployeeName
        selectedAssignmentId={selectedAssignmentId}
        selectedDateKey={assignDate}
        onAnchorDateChange={setAnchorDate}
        onViewModeChange={setViewMode}
        onSelectAssignment={(shift) => setSelectedAssignmentId(shift.id)}
        onSelectDate={(dateKey) => setAssignDate(dateKey)}
      />

      {/* Detail Shift Terpilih & Aksi Hapus */}
      {selectedAssignment && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                {selectedAssignment.employeeName} — {selectedAssignment.shiftName}
              </h3>
              <span className="rounded bg-white px-2 py-0.5 text-xs font-semibold text-indigo-700">
                {getZoneShortLabel(selectedAssignment.timeZoneId)}
              </span>
              {selectedAssignment.isOvernight && (
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-800">
                  <Moon className="h-3 w-3" /> Lintas Tengah Malam
                </span>
              )}
            </div>
            <p className="text-sm text-slate-700">
              {format(parseISO(selectedAssignment.workDate), 'EEEE, dd MMM yyyy', { locale: id })} ·{' '}
              <strong>
                {formatTimeInZone(selectedAssignment.scheduledStartUtc, selectedAssignment.timeZoneId)} –{' '}
                {formatTimeInZone(selectedAssignment.scheduledEndUtc, selectedAssignment.timeZoneId)}
              </strong>{' '}
              ({selectedAssignment.branchName})
            </p>
            {selectedAssignment.notes && (
              <p className="text-xs text-slate-600">Catatan: {selectedAssignment.notes}</p>
            )}
            {selectedAssignment.hasClockedIn && (
              <p className="text-xs font-medium text-amber-800">
                Karyawan sudah clock-in sehingga jadwal ini tidak dapat dihapus.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleDeleteAssignment}
            disabled={isDeleting || selectedAssignment.hasClockedIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            Hapus Jadwal
          </button>
        </section>
      )}

      {/* Modal Tambah Template Shift */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Buat Template Shift Baru</h2>
              <button
                type="button"
                onClick={() => setIsTemplateModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {tplError && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {tplError}
              </div>
            )}

            <form onSubmit={handleCreateTemplate} className="space-y-3.5">
              <div>
                <label htmlFor="tplBranch" className="mb-1 block text-xs font-semibold text-slate-600">
                  Cabang
                </label>
                <select
                  id="tplBranch"
                  value={tplBranchId}
                  onChange={(e) => setTplBranchId(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({getZoneShortLabel(b.timeZoneId)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tplCode" className="mb-1 block text-xs font-semibold text-slate-600">
                    Kode Shift
                  </label>
                  <input
                    id="tplCode"
                    type="text"
                    required
                    maxLength={32}
                    value={tplCode}
                    onChange={(e) => setTplCode(e.target.value)}
                    placeholder="SUBUH"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label htmlFor="tplGrace" className="mb-1 block text-xs font-semibold text-slate-600">
                    Toleransi (menit)
                  </label>
                  <input
                    id="tplGrace"
                    type="number"
                    min={0}
                    max={180}
                    required
                    value={tplGrace}
                    onChange={(e) => setTplGrace(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tplName" className="mb-1 block text-xs font-semibold text-slate-600">
                  Nama Shift
                </label>
                <input
                  id="tplName"
                  type="text"
                  required
                  maxLength={100}
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Shift Subuh"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tplStart" className="mb-1 block text-xs font-semibold text-slate-600">
                    Jam Mulai
                  </label>
                  <input
                    id="tplStart"
                    type="time"
                    required
                    value={tplStart}
                    onChange={(e) => setTplStart(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
                <div>
                  <label htmlFor="tplEnd" className="mb-1 block text-xs font-semibold text-slate-600">
                    Jam Selesai
                  </label>
                  <input
                    id="tplEnd"
                    type="time"
                    required
                    value={tplEnd}
                    onChange={(e) => setTplEnd(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              {isTplOvernightPreview && (
                <p className="inline-flex items-center gap-1.5 rounded-md bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700">
                  <Moon className="h-3.5 w-3.5" />
                  Otomatis terdeteksi sebagai shift lintas tengah malam (+1 hari).
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTemplateModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingTemplate}
                  className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {isSavingTemplate && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
