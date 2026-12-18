using CoreHris.API.Domain.Enums;

namespace CoreHris.API.Domain.Entities;

public class LeaveRequest : BaseEntity
{
    public Guid EmployeeId { get; set; }
    public Employee Employee { get; set; } = null!;

    public Guid LeaveTypeId { get; set; }
    public LeaveType LeaveType { get; set; } = null!;

    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }

    // Dihitung di Service Layer backend (jangan pernah percaya angka TotalDays dari client)
    public int TotalDays { get; set; }
    public string Reason { get; set; } = string.Empty;
    public LeaveRequestStatus Status { get; set; } = LeaveRequestStatus.Pending;

    public Guid? ReviewedByEmployeeId { get; set; }
    public Employee? ReviewedByEmployee { get; set; }
    public DateTimeOffset? ReviewedAtUtc { get; set; }
    public string? ReviewNote { get; set; }

    public void Approve(Guid reviewerId, DateTimeOffset reviewedAtUtc, string? note)
    {
        EnsurePending();
        Status = LeaveRequestStatus.Approved;
        ReviewedByEmployeeId = reviewerId;
        ReviewedAtUtc = reviewedAtUtc.ToUniversalTime();
        ReviewNote = note;
    }

    public void Reject(Guid reviewerId, DateTimeOffset reviewedAtUtc, string? note)
    {
        EnsurePending();
        Status = LeaveRequestStatus.Rejected;
        ReviewedByEmployeeId = reviewerId;
        ReviewedAtUtc = reviewedAtUtc.ToUniversalTime();
        ReviewNote = note;
    }

    public void Cancel()
    {
        EnsurePending();
        Status = LeaveRequestStatus.Cancelled;
    }

    private void EnsurePending()
    {
        if (Status != LeaveRequestStatus.Pending)
            throw new InvalidOperationException($"Pengajuan dengan status '{Status}' tidak dapat diubah lagi.");
    }
}
