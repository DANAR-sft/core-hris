import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { id } from 'date-fns/locale'
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react'
import { api, getApiErrorMessage } from '../../lib/api'
import { getZoneShortLabel } from '../../lib/dateTime'
import type { BranchLookup, LeaveRequestItem, LeaveRequestStatus } from '../../types/api'

const STATUS_BADGE: Record<LeaveRequestStatus, { label: string; className: string }> = {
  Pending: { label: 'Menunggu', className: 'bg-amber-100 text-amber-800' },
  Approved: { label: 'Disetujui', className: 'bg-emerald-100 text-emerald-800' },
  Rejected: { label: 'Ditolak', className: 'bg-red-100 text-red-800' },
  Cancelled: { label: 'Dibatalkan', className: 'bg-slate-200 text-slate-700' },
}

export function AdminLeavesPage() {
  const [branches, setBranches] = useState<BranchLookup[]>([])
  const [statusFilter, setStatusFilter] = useState<'' | LeaveRequestStatus>('Pending')
  const [branchId, setBranchId] = useState('')
  const [requests, setRequests] = useState<LeaveRequestItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const [reviewTarget, setReviewTarget] = useState<LeaveRequestItem | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [isReviewing, setIsReviewing] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get<BranchLookup[]>('/api/admin/reference/branches')
      .then((res) => {
        if (!cancelled) setBranches(res.data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const fetchRequests = useCallback(async (status: string, bId: string) => {
    const params: Record<string, string> = {}
    if (status) params.status = status
    if (bId) params.branchId = bId
    const { data } = await api.get<LeaveRequestItem[]>('/api/admin/leaves/requests', { params })
    setRequests(data)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      try {
        const params: Record<string, string> = {}
        if (statusFilter) params.status = statusFilter
        if (branchId) params.branchId = branchId
        const { data } = await api.get<LeaveRequestItem[]>('/api/admin/leaves/requests', { params })
        if (!cancelled) setRequests(data)
      } catch (err) {
        if (!cancelled) setFeedback({ type: 'error', message: getApiErrorMessage(err) })
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [statusFilter, branchId])

  const openReviewModal = (item: LeaveRequestItem) => {
    setReviewTarget(item)
    setReviewNote('')
    setReviewError(null)
  }

  const handleReviewDecision = async (approve: boolean) => {
    if (!reviewTarget) return
    setReviewError(null)
    setFeedback(null)
    setIsReviewing(true)
    try {
      const { data } = await api.post<LeaveRequestItem>(
        `/api/admin/leaves/requests/${reviewTarget.id}/review`,
        {
          approve,
          reviewNote: reviewNote.trim() ? reviewNote.trim() : null,
        },
      )

      setReviewTarget(null)
      setFeedback({
        type: 'success',
        message: approve
          ? `Pengajuan ${data.leaveTypeName} milik ${data.employeeName} (${data.totalDays} hari) disetujui.`
          : `Pengajuan ${data.leaveTypeName} milik ${data.employeeName} ditolak.`,
      })
      await fetchRequests(statusFilter, branchId)
    } catch (err) {
      setReviewError(getApiErrorMessage(err))
    } finally {
      setIsReviewing(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Approval Pengajuan Cuti</h1>
        <p className="mt-1 text-sm text-slate-500">
          Menyetujui cuti berkuota otomatis memotong saldo dalam transaksi database serta mengecek bentrok jadwal shift.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | LeaveRequestStatus)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
          >
            <option value="Pending">Menunggu Persetujuan</option>
            <option value="Approved">Disetujui</option>
            <option value="Rejected">Ditolak</option>
            <option value="Cancelled">Dibatalkan</option>
            <option value="">Semua Status</option>
          </select>

          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
          >
            <option value="">Semua Cabang</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name} ({getZoneShortLabel(branch.timeZoneId)})
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs font-medium text-slate-500">
          Menampilkan {requests.length} pengajuan
        </span>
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

      {/* Tabel Pengajuan */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-6 py-3">Karyawan</th>
                <th className="px-6 py-3">Jenis</th>
                <th className="px-6 py-3">Tanggal &amp; Durasi</th>
                <th className="px-6 py-3">Alasan</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-indigo-600" />
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                    Tidak ada pengajuan cuti untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                requests.map((item) => {
                  const badge = STATUS_BADGE[item.status]
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5">
                        <p className="font-medium text-slate-900">{item.employeeName}</p>
                        <p className="text-xs text-slate-500">
                          {item.employeeCode} · {item.branchName}
                        </p>
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-700">
                        {item.leaveTypeName}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap text-slate-600">
                        <p>
                          {format(parseISO(item.startDate), 'dd MMM yyyy', { locale: id })} –{' '}
                          {format(parseISO(item.endDate), 'dd MMM yyyy', { locale: id })}
                        </p>
                        <p className="text-xs text-slate-500">{item.totalDays} hari</p>
                      </td>
                      <td className="max-w-xs px-6 py-3.5 text-slate-600">
                        <p className="truncate" title={item.reason}>
                          {item.reason}
                        </p>
                        {item.reviewNote && (
                          <p className="mt-0.5 text-xs text-slate-400">
                            Catatan HR ({item.reviewedByName}): {item.reviewNote}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        {item.status === 'Pending' ? (
                          <button
                            type="button"
                            onClick={() => openReviewModal(item)}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                          >
                            Tinjau
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {item.reviewedByName ?? '—'}
                          </span>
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

      {/* Modal Review Setujui / Tolak */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Tinjau Pengajuan Cuti</h2>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p>
                <strong>{reviewTarget.employeeName}</strong> ({reviewTarget.employeeCode}) ·{' '}
                {reviewTarget.branchName}
              </p>
              <p>
                {reviewTarget.leaveTypeName}:{' '}
                <strong>
                  {format(parseISO(reviewTarget.startDate), 'dd MMM yyyy', { locale: id })} –{' '}
                  {format(parseISO(reviewTarget.endDate), 'dd MMM yyyy', { locale: id })}
                </strong>{' '}
                ({reviewTarget.totalDays} hari)
              </p>
              <p className="text-slate-600">Alasan: {reviewTarget.reason}</p>
            </div>

            {reviewError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                <p>{reviewError}</p>
                {reviewError.toLowerCase().includes('jadwal shift') && (
                  <Link
                    to="/admin/shifts"
                    onClick={() => setReviewTarget(null)}
                    className="mt-1.5 inline-block font-semibold underline"
                  >
                    Buka Kelola Jadwal Shift →
                  </Link>
                )}
              </div>
            )}

            <div className="mt-4">
              <label htmlFor="reviewNote" className="mb-1 block text-xs font-semibold text-slate-600">
                Catatan HR (opsional)
              </label>
              <textarea
                id="reviewNote"
                rows={3}
                maxLength={500}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Tambahkan catatan persetujuan atau alasan penolakan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                disabled={isReviewing}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleReviewDecision(false)}
                disabled={isReviewing}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                Tolak
              </button>
              <button
                type="button"
                onClick={() => handleReviewDecision(true)}
                disabled={isReviewing}
                className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {isReviewing && <Loader2 className="h-4 w-4 animate-spin" />}
                Setujui
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
