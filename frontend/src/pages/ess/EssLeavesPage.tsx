import { useCallback, useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { format, parseISO } from 'date-fns'
import { AlertCircle, CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { api, getApiErrorMessage } from '../../lib/api'
import {
  calculateInclusiveDays,
  createLeaveRequestSchema,
  type LeaveRequestFormValues,
} from '../../schemas/leaveSchema'
import type { LeaveBalance, LeaveRequestItem, LeaveRequestStatus, LeaveType } from '../../types/api'

const STATUS_BADGE: Record<LeaveRequestStatus, { label: string; className: string }> = {
  Pending: { label: 'Menunggu', className: 'bg-amber-100 text-amber-800' },
  Approved: { label: 'Disetujui', className: 'bg-emerald-100 text-emerald-800' },
  Rejected: { label: 'Ditolak', className: 'bg-red-100 text-red-800' },
  Cancelled: { label: 'Dibatalkan', className: 'bg-slate-200 text-slate-700' },
}

function getTodayDateString(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

export function EssLeavesPage() {
  const today = useMemo(() => getTodayDateString(), [])
  const currentYear = Number(today.slice(0, 4))

  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([])
  const [balances, setBalances] = useState<LeaveBalance[]>([])
  const [requests, setRequests] = useState<LeaveRequestItem[]>([])
  const [balanceYear, setBalanceYear] = useState<number>(currentYear)
  const [isLoadingInitial, setIsLoadingInitial] = useState(true)
  const [isLoadingBalances, setIsLoadingBalances] = useState(false)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const schema = useMemo(
    () => createLeaveRequestSchema(leaveTypes, balances, isLoadingBalances),
    [leaveTypes, balances, isLoadingBalances],
  )

  const {
    register,
    handleSubmit,
    control,
    reset,
    trigger,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LeaveRequestFormValues>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      leaveTypeId: '',
      startDate: today,
      endDate: today,
      reason: '',
    },
  })

  const watchedLeaveTypeId = useWatch({ control, name: 'leaveTypeId' })
  const watchedStartDate = useWatch({ control, name: 'startDate' })
  const watchedEndDate = useWatch({ control, name: 'endDate' })

  const activeYear = /^\d{4}-\d{2}-\d{2}$/.test(watchedStartDate ?? '')
    ? Number(watchedStartDate.slice(0, 4))
    : currentYear

  const fetchBalances = useCallback(async (year: number) => {
    setIsLoadingBalances(true)
    try {
      const { data } = await api.get<LeaveBalance[]>('/api/ess/leaves/balances', {
        params: { year },
      })
      setBalances(data)
      setBalanceYear(year)
    } catch (err) {
      setFeedback({ type: 'error', message: getApiErrorMessage(err) })
    } finally {
      setIsLoadingBalances(false)
    }
  }, [])

  const fetchRequests = useCallback(async () => {
    const { data } = await api.get<LeaveRequestItem[]>('/api/ess/leaves/requests')
    setRequests(data)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadInitial() {
      setIsLoadingInitial(true)
      try {
        const [typesRes, balancesRes, requestsRes] = await Promise.all([
          api.get<LeaveType[]>('/api/ess/leaves/types'),
          api.get<LeaveBalance[]>('/api/ess/leaves/balances', { params: { year: currentYear } }),
          api.get<LeaveRequestItem[]>('/api/ess/leaves/requests'),
        ])

        if (cancelled) return

        setLeaveTypes(typesRes.data)
        setBalances(balancesRes.data)
        setBalanceYear(currentYear)
        setRequests(requestsRes.data)

        const defaultType = typesRes.data.find((t) => t.code === 'ANNUAL') ?? typesRes.data[0]
        if (defaultType) {
          setValue('leaveTypeId', defaultType.id, { shouldValidate: true })
        }
      } catch (err) {
        if (!cancelled) {
          setFeedback({ type: 'error', message: getApiErrorMessage(err) })
        }
      } finally {
        if (!cancelled) {
          setIsLoadingInitial(false)
        }
      }
    }

    void loadInitial()
    return () => {
      cancelled = true
    }
  }, [currentYear, setValue])

  useEffect(() => {
    if (isLoadingInitial || activeYear === balanceYear) return
    const timeoutId = window.setTimeout(() => {
      void fetchBalances(activeYear)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [activeYear, balanceYear, fetchBalances, isLoadingInitial])

  useEffect(() => {
    if (isLoadingInitial || isLoadingBalances || activeYear !== balanceYear) return
    void trigger(['startDate', 'endDate'])
  }, [
    watchedStartDate,
    watchedEndDate,
    watchedLeaveTypeId,
    balances,
    activeYear,
    balanceYear,
    isLoadingInitial,
    isLoadingBalances,
    trigger,
  ])

  const selectedType = leaveTypes.find((t) => t.id === watchedLeaveTypeId)
  const selectedBalance = balances.find(
    (b) => b.leaveTypeId === watchedLeaveTypeId && b.year === activeYear,
  )
  const estimatedDays = calculateInclusiveDays(watchedStartDate ?? '', watchedEndDate ?? '')

  const onSubmit = async (values: LeaveRequestFormValues) => {
    setFeedback(null)
    try {
      await api.post<LeaveRequestItem>('/api/ess/leaves/requests', values)
      setFeedback({
        type: 'success',
        message: 'Pengajuan cuti/izin berhasil dikirim dan menunggu persetujuan Admin HR.',
      })

      reset({
        leaveTypeId: values.leaveTypeId,
        startDate: today,
        endDate: today,
        reason: '',
      })

      await Promise.all([fetchBalances(activeYear), fetchRequests()])
    } catch (err) {
      setFeedback({ type: 'error', message: getApiErrorMessage(err) })
    }
  }

  const handleCancelRequest = async (requestId: string) => {
    setFeedback(null)
    setCancellingId(requestId)
    try {
      await api.post<LeaveRequestItem>(`/api/ess/leaves/requests/${requestId}/cancel`)
      setFeedback({ type: 'success', message: 'Pengajuan berhasil dibatalkan.' })
      await Promise.all([fetchBalances(activeYear), fetchRequests()])
    } catch (err) {
      setFeedback({ type: 'error', message: getApiErrorMessage(err) })
    } finally {
      setCancellingId(null)
    }
  }

  if (isLoadingInitial) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" />
        Memuat data cuti &amp; kuota...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pengajuan Cuti &amp; Izin</h1>
        <p className="mt-1 text-sm text-slate-500">
          Validasi tanggal, aturan lintas tahun, dan sisa kuota tersedia dicek langsung sebelum dikirim.
        </p>
      </div>

      {/* Ringkasan Kuota */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {balances.length > 0 ? (
          balances.map((b) => (
            <div
              key={b.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-800">{b.leaveTypeName}</p>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {b.year}
                </span>
              </div>
              <p className="mt-3 text-3xl font-bold text-indigo-600">
                {b.availableDays} <span className="text-sm font-normal text-slate-500">hari tersedia</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>Alokasi: {b.allocatedDays}</span>
                <span>Terpakai: {b.usedDays}</span>
                <span>Pending: {b.pendingDays}</span>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 sm:col-span-2 lg:col-span-3">
            Belum ada saldo kuota cuti untuk tahun <strong>{balanceYear}</strong>. Pengajuan cuti tanpa kuota (Cuti Sakit / Izin Khusus) tetap bisa digunakan.
          </div>
        )}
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

      {/* Formulir Pengajuan */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Buat Pengajuan Baru</h2>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="leaveTypeId" className="mb-1 block text-sm font-medium text-slate-700">
                Jenis Cuti / Izin
              </label>
              <select
                id="leaveTypeId"
                {...register('leaveTypeId')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
              >
                <option value="">-- Pilih jenis --</option>
                {leaveTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name} {type.requiresQuota ? '(Potong Kuota)' : '(Tanpa Kuota)'}
                  </option>
                ))}
              </select>
              {errors.leaveTypeId && (
                <p className="mt-1 text-xs text-red-600">{errors.leaveTypeId.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="startDate" className="mb-1 block text-sm font-medium text-slate-700">
                Tanggal Mulai
              </label>
              <input
                id="startDate"
                type="date"
                {...register('startDate')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
              />
              {errors.startDate && (
                <p className="mt-1 text-xs text-red-600">{errors.startDate.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="endDate" className="mb-1 block text-sm font-medium text-slate-700">
                Tanggal Selesai
              </label>
              <input
                id="endDate"
                type="date"
                {...register('endDate')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
              />
              {errors.endDate && (
                <p className="mt-1 text-xs text-red-600">{errors.endDate.message}</p>
              )}
            </div>
          </div>

          {/* Ringkasan Hitungan Live */}
          {estimatedDays !== null && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              <span>
                Durasi diajukan: <strong>{estimatedDays} hari kalender</strong>
              </span>
              {selectedType?.requiresQuota && selectedBalance && (
                <span className="ml-3 text-slate-500">
                  · Estimasi sisa tersedia setelah pengajuan:{' '}
                  <strong
                    className={
                      selectedBalance.availableDays - estimatedDays < 0
                        ? 'text-red-600'
                        : 'text-emerald-700'
                    }
                  >
                    {selectedBalance.availableDays - estimatedDays} hari
                  </strong>
                </span>
              )}
            </div>
          )}

          <div>
            <label htmlFor="reason" className="mb-1 block text-sm font-medium text-slate-700">
              Alasan Pengajuan
            </label>
            <textarea
              id="reason"
              rows={3}
              {...register('reason')}
              placeholder="Jelaskan alasan singkat pengajuan cuti atau izin (minimal 5 karakter)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
            {errors.reason && (
              <p className="mt-1 text-xs text-red-600">{errors.reason.message}</p>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting || isLoadingBalances}
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Kirim Pengajuan
            </button>
          </div>
        </form>
      </section>

      {/* Tabel Riwayat Pengajuan */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">Riwayat Pengajuan Saya</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-6 py-3">Jenis</th>
                <th className="px-6 py-3">Tanggal</th>
                <th className="px-6 py-3">Durasi</th>
                <th className="px-6 py-3">Alasan</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Belum ada riwayat pengajuan cuti/izin.
                  </td>
                </tr>
              ) : (
                requests.map((item) => {
                  const badge = STATUS_BADGE[item.status]
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5 font-medium text-slate-900">{item.leaveTypeName}</td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-600">
                        {format(parseISO(item.startDate), 'dd MMM yyyy')} –{' '}
                        {format(parseISO(item.endDate), 'dd MMM yyyy')}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-600">
                        {item.totalDays} hari
                      </td>
                      <td className="max-w-xs px-6 py-3.5 text-slate-600">
                        <p className="truncate" title={item.reason}>
                          {item.reason}
                        </p>
                        {item.reviewNote && (
                          <p className="mt-0.5 text-xs text-slate-400">
                            Catatan HR: {item.reviewNote}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {item.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() => handleCancelRequest(item.id)}
                            disabled={cancellingId === item.id}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Batalkan
                          </button>
                        )}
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
