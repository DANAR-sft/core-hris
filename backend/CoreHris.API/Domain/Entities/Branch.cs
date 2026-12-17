namespace CoreHris.Api.Domain.Entities;

public class Branch : BaseEntity
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;

    // IANA Timezone ID: "Asia/Jakarta" (WIB), "Asia/Makassar" (WITA), "Asia/Jayapura" (WIT)
    public string TimeZoneId { get; set; } = "Asia/Jakarta";

    public ICollection<Employee> Employees { get; set; } = new List<Employee>();
    public ICollection<ShiftTemplate> ShiftTemplates { get; set; } = new List<ShiftTemplate>();
}
