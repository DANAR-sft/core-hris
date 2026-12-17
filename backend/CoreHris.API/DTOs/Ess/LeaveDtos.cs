namespace CoreHris.Api.DTOs.Ess;

public record LeaveTypeDto(
    Guid Id,
    string Code,
    string Name,
    bool RequiresQuota,
    int DefaultAnnualQuota);

public record LeaveBalanceDto(
    Guid Id,
    Guid LeaveTypeId,
    string LeaveTypeCode,
    string LeaveTypeName,
    int Year,
    int AllocatedDays,
    int UsedDays,
    int RemainingDays,
    int PendingDays,
    int AvailableDays);

public record CreateLeaveRequest(
    Guid LeaveTypeId,
    DateOnly StartDate,
    DateOnly EndDate,
    string Reason);

public record ReviewLeaveRequest(bool Approve, string? ReviewNote);

public record LeaveRequestDto(
    Guid Id,
    Guid EmployeeId,
    string EmployeeCode,
    string EmployeeName,
    string BranchName,
    Guid LeaveTypeId,
    string LeaveTypeCode,
    string LeaveTypeName,
    DateOnly StartDate,
    DateOnly EndDate,
    int TotalDays,
    string Reason,
    string Status,
    DateTimeOffset CreatedAtUtc,
    string? ReviewedByName,
    DateTimeOffset? ReviewedAtUtc,
    string? ReviewNote);
