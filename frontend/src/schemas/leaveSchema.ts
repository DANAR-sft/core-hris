import { differenceInCalendarDays, isValid, parseISO } from 'date-fns'
import { z } from 'zod'
import type { LeaveBalance, LeaveType } from '../types/api'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function calculateInclusiveDays(startDate: string, endDate: string): number | null {
  if (!DATE_PATTERN.test(startDate) || !DATE_PATTERN.test(endDate)) return null

  const start = parseISO(startDate)
  const end = parseISO(endDate)
  if (!isValid(start) || !isValid(end)) return null

  const diff = differenceInCalendarDays(end, start)
  return diff >= 0 ? diff + 1 : null
}

export function createLeaveRequestSchema(
  leaveTypes: LeaveType[],
  balances: LeaveBalance[],
  isLoadingBalances: boolean,
) {
  return z
    .object({
      leaveTypeId: z.string().min(1, { error: 'Pilih jenis cuti atau izin.' }),
      startDate: z
        .string()
        .regex(DATE_PATTERN, { error: 'Tanggal mulai wajib berformat YYYY-MM-DD.' }),
      endDate: z
        .string()
        .regex(DATE_PATTERN, { error: 'Tanggal selesai wajib berformat YYYY-MM-DD.' }),
      reason: z
        .string()
        .trim()
        .min(5, { error: 'Alasan minimal 5 karakter.' })
        .max(500, { error: 'Alasan maksimal 500 karakter.' }),
    })
    .superRefine((data, ctx) => {
      const start = parseISO(data.startDate)
      const end = parseISO(data.endDate)

      if (!isValid(start)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Tanggal mulai tidak valid.',
          path: ['startDate'],
        })
        return
      }

      if (!isValid(end)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Tanggal selesai tidak valid.',
          path: ['endDate'],
        })
        return
      }

      if (end < start) {
        ctx.addIssue({
          code: 'custom',
          message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
          path: ['endDate'],
        })
        return
      }

      if (start.getFullYear() !== end.getFullYear()) {
        ctx.addIssue({
          code: 'custom',
          message: 'Pengajuan lintas tahun harus dipisah per tahun kalender.',
          path: ['endDate'],
        })
        return
      }

      const selectedType = leaveTypes.find((t) => t.id === data.leaveTypeId)
      if (!selectedType?.requiresQuota || isLoadingBalances) return

      const requestedDays = differenceInCalendarDays(end, start) + 1
      const balance = balances.find(
        (b) => b.leaveTypeId === selectedType.id && b.year === start.getFullYear(),
      )

      if (!balance) {
        ctx.addIssue({
          code: 'custom',
          message: `Kuota '${selectedType.name}' tahun ${start.getFullYear()} belum tersedia. Hubungi Admin HR.`,
          path: ['startDate'],
        })
        return
      }

      if (requestedDays > balance.availableDays) {
        ctx.addIssue({
          code: 'custom',
          message: `Kuota tidak mencukupi. Tersedia: ${balance.availableDays} hari (setelah dikurangi pending), diminta: ${requestedDays} hari.`,
          path: ['endDate'],
        })
      }
    })
}

export type LeaveRequestFormValues = z.infer<ReturnType<typeof createLeaveRequestSchema>>
