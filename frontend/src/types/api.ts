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

export interface BranchLookup {
  id: string
  code: string
  name: string
  timeZoneId: string
}

export interface EmployeeLookup {
  id: string
  employeeCode: string
  fullName: string
  position: string
  branchId: string
  branchName: string
  timeZoneId: string
}

export interface ShiftTemplate {
  id: string
  branchId: string
  branchName: string
  timeZoneId: string
  code: string
  name: string
  startTime: string
  endTime: string
  gracePeriodMinutes: number
  isOvernight: boolean
  isActive: boolean
}

export interface CreateShiftTemplatePayload {
  branchId: string
  code: string
  name: string
  startTime: string
  endTime: string
  gracePeriodMinutes: number
}

export interface ShiftAssignment {
  id: string
  employeeId: string
  employeeCode: string
  employeeName: string
  branchId: string
  branchName: string
  timeZoneId: string
  shiftTemplateId: string
  shiftCode: string
  shiftName: string
  workDate: string
  scheduledStartUtc: string
  scheduledEndUtc: string
  scheduledStartLocal: string
  scheduledEndLocal: string
  isOvernight: boolean
  gracePeriodMinutes: number
  notes: string | null
  attendanceStatus: AttendanceStatus | null
  hasClockedIn: boolean
  hasClockedOut: boolean
}

export interface AssignShiftPayload {
  employeeId: string
  shiftTemplateId: string
  workDate: string
  notes: string | null
}

export interface AttendanceLog {
  id: string
  employeeId: string
  employeeName: string
  shiftAssignmentId: string
  shiftName: string
  workDate: string
  timeZoneId: string
  scheduledStartLocal: string
  scheduledEndLocal: string
  clockInUtc: string
  clockInLocal: string
  clockOutUtc: string | null
  clockOutLocal: string | null
  lateMinutes: number
  earlyLeaveMinutes: number
  status: AttendanceStatus
  clockInNote: string | null
}

export interface ClockInPayload {
  shiftAssignmentId: string
  note: string | null
}

export interface ClockOutPayload {
  shiftAssignmentId: string
}

export interface ReviewLeavePayload {
  approve: boolean
  reviewNote: string | null
}
