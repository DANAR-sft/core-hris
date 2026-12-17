using CoreHris.Api.Domain.Enums;

namespace CoreHris.Api.Domain.Entities;

public class AttendanceLog : BaseEntity
{
    public Guid EmployeeId { get; set; }
    public Employee Employee { get; set; } = null!;

    public Guid ShiftAssignmentId { get; set; }
    public ShiftAssignment ShiftAssignment { get; set; } = null!;

    public DateTimeOffset ClockInUtc { get; set; }
    public DateTimeOffset? ClockOutUtc { get; set; }
    public int LateMinutes { get; set; }
    public int EarlyLeaveMinutes { get; set; }
    public AttendanceStatus Status { get; set; } = AttendanceStatus.OnTime;
    public string? ClockInNote { get; set; }
}
