namespace CoreHris.Api.DTOs.Admin;

public record CreateShiftTemplateRequest(
    Guid BranchId,
    string Code,
    string Name,
    TimeOnly StartTime,
    TimeOnly EndTime,
    int GracePeriodMinutes);

public record ShiftTemplateDto(
    Guid Id,
    Guid BranchId,
    string BranchName,
    string TimeZoneId,
    string Code,
    string Name,
    TimeOnly StartTime,
    TimeOnly EndTime,
    int GracePeriodMinutes,
    bool IsOvernight,
    bool IsActive);

public record AssignShiftRequest(
    Guid EmployeeId,
    Guid ShiftTemplateId,
    DateOnly WorkDate,
    string? Notes);

public record ShiftAssignmentDto(
    Guid Id,
    Guid EmployeeId,
    string EmployeeCode,
    string EmployeeName,
    Guid BranchId,
    string BranchName,
    string TimeZoneId,
    Guid ShiftTemplateId,
    string ShiftCode,
    string ShiftName,
    DateOnly WorkDate,
    DateTimeOffset ScheduledStartUtc,
    DateTimeOffset ScheduledEndUtc,
    DateTimeOffset ScheduledStartLocal,
    DateTimeOffset ScheduledEndLocal,
    bool IsOvernight,
    int GracePeriodMinutes,
    string? Notes,
    string? AttendanceStatus,
    bool HasClockedIn,
    bool HasClockedOut);
