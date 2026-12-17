namespace CoreHris.Api.DTOs.Ess;

public record ClockInRequest(Guid ShiftAssignmentId, string? Note);

public record ClockOutRequest(Guid ShiftAssignmentId);

public record AttendanceLogDto(
    Guid Id,
    Guid EmployeeId,
    string EmployeeName,
    Guid ShiftAssignmentId,
    string ShiftName,
    DateOnly WorkDate,
    string TimeZoneId,
    DateTimeOffset ScheduledStartLocal,
    DateTimeOffset ScheduledEndLocal,
    DateTimeOffset ClockInUtc,
    DateTimeOffset ClockInLocal,
    DateTimeOffset? ClockOutUtc,
    DateTimeOffset? ClockOutLocal,
    int LateMinutes,
    int EarlyLeaveMinutes,
    string Status,
    string? ClockInNote);
