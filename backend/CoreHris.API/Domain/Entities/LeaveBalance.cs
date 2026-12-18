namespace CoreHris.API.Domain.Entities;

public class LeaveBalance : BaseEntity
{
    public Guid EmployeeId { get; set; }
    public Employee Employee { get; set; } = null!;

    public Guid LeaveTypeId { get; set; }
    public LeaveType LeaveType { get; set; } = null!;

    public int Year { get; set; }
    public int AllocatedDays { get; set; }
    public int UsedDays { get; set; }

    public int RemainingDays => AllocatedDays - UsedDays;

    public void Deduct(int days)
    {
        if (days <= 0)
            throw new ArgumentOutOfRangeException(nameof(days), "Jumlah hari cuti harus lebih dari 0.");

        if (days > RemainingDays)
            throw new InvalidOperationException($"Sisa kuota cuti tidak mencukupi. Sisa: {RemainingDays} hari, diminta: {days} hari.");

        UsedDays += days;
    }

    public void Restore(int days)
    {
        if (days <= 0)
            throw new ArgumentOutOfRangeException(nameof(days), "Jumlah hari pengembalian harus lebih dari 0.");

        if (days > UsedDays)
            throw new InvalidOperationException("Jumlah hari yang dikembalikan melebihi kuota yang sudah terpakai.");

        UsedDays -= days;
    }
}

