namespace CoreHris.API.Domain.Entities;

public class ShiftAssignment : BaseEntity
{
    public Guid EmployeeId { get; set; }
    public Employee Employee { get; set; } = null!;

    public Guid ShiftTemplateId { get; set; }
    public ShiftTemplate ShiftTemplate { get; set; } = null!;

    // Tanggal kerja lokal cabang ketika shift DIMULAI
    public DateOnly WorkDate { get; set; }

    // Snapshot waktu UTC hasil konversi dari (WorkDate + StartTime/EndTime + TimeZoneId)
    // Memungkinkan deteksi bentrok lintas tengah malam & lintas zona waktu secara cepat & akurat
    public DateTimeOffset ScheduledStartUtc { get; set; }
    public DateTimeOffset ScheduledEndUtc { get; set; }

    public string? Notes { get; set; }

    public AttendanceLog? AttendanceLog { get; set; }
}
