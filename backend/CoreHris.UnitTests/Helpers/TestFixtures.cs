using CoreHris.API.Common;
using CoreHris.API.Data;
using CoreHris.API.Domain.Entities;
using CoreHris.API.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace CoreHris.UnitTests.Helpers;

public sealed class FakeDateTimeProvider(DateTimeOffset initialUtc) : IDateTimeProvider
{
    public DateTimeOffset UtcNow { get; set; } = initialUtc.ToUniversalTime();
}

public static class TestDbFactory
{
    public static AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"CoreHrisTest_{Guid.NewGuid()}")
            .ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning))
            .Options;

        return new AppDbContext(options);
    }

    public static async Task<TestSeed> SeedBasicAsync(AppDbContext context)
    {
        var jkt = new Branch { Code = "JKT", Name = "Jakarta", TimeZoneId = "Asia/Jakarta" };
        var mks = new Branch { Code = "MKS", Name = "Makassar", TimeZoneId = "Asia/Makassar" };
        context.Branches.AddRange(jkt, mks);

        var morningJkt = new ShiftTemplate
        {
            BranchId = jkt.Id,
            Branch = jkt,
            Code = "PAGI",
            Name = "Shift Pagi",
            StartTime = new TimeOnly(8, 0),
            EndTime = new TimeOnly(16, 0),
            GracePeriodMinutes = 15
        };
        var afternoonJkt = new ShiftTemplate
        {
            BranchId = jkt.Id,
            Branch = jkt,
            Code = "SIANG",
            Name = "Shift Siang",
            StartTime = new TimeOnly(14, 0),
            EndTime = new TimeOnly(22, 0),
            GracePeriodMinutes = 15
        };
        var nightJkt = new ShiftTemplate
        {
            BranchId = jkt.Id,
            Branch = jkt,
            Code = "MALAM",
            Name = "Shift Malam",
            StartTime = new TimeOnly(22, 0),
            EndTime = new TimeOnly(6, 0),
            GracePeriodMinutes = 15
        };
        var earlyJkt = new ShiftTemplate
        {
            BranchId = jkt.Id,
            Branch = jkt,
            Code = "SUBUH",
            Name = "Shift Subuh",
            StartTime = new TimeOnly(5, 0),
            EndTime = new TimeOnly(13, 0),
            GracePeriodMinutes = 15
        };
        var morningMks = new ShiftTemplate
        {
            BranchId = mks.Id,
            Branch = mks,
            Code = "PAGI",
            Name = "Shift Pagi MKS",
            StartTime = new TimeOnly(8, 0),
            EndTime = new TimeOnly(16, 0),
            GracePeriodMinutes = 15
        };
        context.ShiftTemplates.AddRange(morningJkt, afternoonJkt, nightJkt, earlyJkt, morningMks);

        var admin = new Employee
        {
            EmployeeCode = "EMP-001",
            FullName = "Admin HR",
            Email = "admin@test.local",
            PasswordHash = "hash",
            Position = "HR Manager",
            Role = UserRole.AdminHR,
            HireDate = new DateOnly(2024, 1, 1),
            BranchId = jkt.Id,
            Branch = jkt
        };
        var employee = new Employee
        {
            EmployeeCode = "EMP-002",
            FullName = "Budi Santoso",
            Email = "budi@test.local",
            PasswordHash = "hash",
            Position = "Staff",
            Role = UserRole.Employee,
            HireDate = new DateOnly(2025, 1, 1),
            BranchId = jkt.Id,
            Branch = jkt
        };
        var otherEmployee = new Employee
        {
            EmployeeCode = "EMP-003",
            FullName = "Siti Rahma",
            Email = "siti@test.local",
            PasswordHash = "hash",
            Position = "Staff",
            Role = UserRole.Employee,
            HireDate = new DateOnly(2025, 1, 1),
            BranchId = mks.Id,
            Branch = mks
        };
        context.Employees.AddRange(admin, employee, otherEmployee);

        var annualLeave = new LeaveType
        {
            Code = "ANNUAL",
            Name = "Cuti Tahunan",
            RequiresQuota = true,
            DefaultAnnualQuota = 12
        };
        var sickLeave = new LeaveType
        {
            Code = "SICK",
            Name = "Cuti Sakit",
            RequiresQuota = false,
            DefaultAnnualQuota = 0
        };
        context.LeaveTypes.AddRange(annualLeave, sickLeave);

        var balance = new LeaveBalance
        {
            EmployeeId = employee.Id,
            Employee = employee,
            LeaveTypeId = annualLeave.Id,
            LeaveType = annualLeave,
            Year = 2026,
            AllocatedDays = 12,
            UsedDays = 2 // Sisa awal = 10 hari
        };
        context.LeaveBalances.Add(balance);

        await context.SaveChangesAsync();

        return new TestSeed(
            jkt, mks,
            morningJkt, afternoonJkt, nightJkt, earlyJkt, morningMks,
            admin, employee, otherEmployee,
            annualLeave, sickLeave, balance);
    }
}

public record TestSeed(
    Branch Jakarta,
    Branch Makassar,
    ShiftTemplate MorningJkt,
    ShiftTemplate AfternoonJkt,
    ShiftTemplate NightJkt,
    ShiftTemplate EarlyJkt,
    ShiftTemplate MorningMks,
    Employee Admin,
    Employee Budi,
    Employee Siti,
    LeaveType AnnualLeave,
    LeaveType SickLeave,
    LeaveBalance BudiBalance2026);
