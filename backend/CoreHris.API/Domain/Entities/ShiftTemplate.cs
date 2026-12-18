namespace CoreHris.API.Domain.Entities;

public class ShiftTemplate : BaseEntity
{
    public Guid BranchId { get; set; }
    public Branch Branch { get; set; } = null!;

    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public TimeOnly StartTime { get; set; }
    public TimeOnly EndTime { get; set; }
    public int GracePeriodMinutes { get; set; } = 15;
    public bool IsActive { get; set; } = true;

    public ICollection<ShiftAssignment> ShiftAssignments { get; set; } = new List<ShiftAssignment>();

    // Contoh: Shift Malam 22:00 - 06:00 → EndTime <= StartTime artinya berakhir besok harinya
    public bool IsOvernight() => EndTime <= StartTime;
}
