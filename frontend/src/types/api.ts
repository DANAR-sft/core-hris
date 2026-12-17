export type UserRole = 'Employee' | 'AdminHR'

export type LeaveRequestStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled'

export type AttendanceStatus = 'OnTime' | 'Late' | 'Absent'

export interface UserProfile {
  id: string
  employeeCode: string
  fullName: string
  email: string
  position: string
  role: UserRole
  branchId: string
  branchName: string
  timeZoneId: string
}

export interface AuthResponse {
  accessToken: string
  expiresAtUtc: string
  user: UserProfile
}

export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  errors?: Record<string, string[]>
  traceId?: string
}

export interface LeaveType {
  id: string
  code: string
  name: string
  requiresQuota: boolean
  defaultAnnualQuota: number
}

export interface LeaveBalance {
  id: string
  leaveTypeId: string
  leaveTypeCode: string
  leaveTypeName: string
  year: number
  allocatedDays: number
  usedDays: number
  remainingDays: number
  pendingDays: number
  availableDays: number
}

export interface LeaveRequestItem {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  branchName: string
  leaveTypeId: string
  leaveTypeCode: string
  leaveTypeName: string
  startDate: string
  endDate: string
  totalDays: number
  reason: string
  status: LeaveRequestStatus
  createdAtUtc: string
  reviewedByName: string | null
  reviewedAtUtc: string | null
  reviewNote: string | null
}

export interface CreateLeaveRequestPayload {
  leaveTypeId: string
  startDate: string
  endDate: string
  reason: string
}
