using CoreHris.API.Domain.Entities;
using CoreHris.API.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace CoreHris.API.Data;

public static class DbInitializer
{
    public static async Task SeedAsync(AppDbContext context)
    {
        if (!await context.Branches.AnyAsync())
        {
            context.Branches.AddRange(
                new Branch
                {
                    Code = "JKT",
                    Name = "Kantor Pusat Jakarta",
                    TimeZoneId = "Asia/Jakarta"
                },
                new Branch
                {
                    Code = "MKS",
                    Name = "Kantor Cabang Makassar",
                    TimeZoneId = "Asia/Makassar"
                }
            );
            await context.SaveChangesAsync();
        }

        var jktBranch = await context.Branches.FirstAsync(b => b.Code == "JKT");
        var mksBranch = await context.Branches.FirstAsync(b => b.Code == "MKS");

        if (!await context.ShiftTemplates.AnyAsync())
        {
            var templates = new List<ShiftTemplate>();

            foreach (var branch in new[] { jktBranch, mksBranch })
            {
                templates.AddRange(
                    new ShiftTemplate
                    {
                        BranchId = branch.Id,
                        Code = "PAGI",
                        Name = "Shift Pagi",
                        StartTime = new TimeOnly(8, 0),
                        EndTime = new TimeOnly(16, 0),
                        GracePeriodMinutes = 15
                    },
                    new ShiftTemplate
                    {
                        BranchId = branch.Id,
                        Code = "SIANG",
                        Name = "Shift Siang",
                        StartTime = new TimeOnly(14, 0),
                        EndTime = new TimeOnly(22, 0),
                        GracePeriodMinutes = 15
                    },
                    new ShiftTemplate
                    {
                        BranchId = branch.Id,
                        Code = "MALAM",
                        Name = "Shift Malam",
                        StartTime = new TimeOnly(22, 0),
                        EndTime = new TimeOnly(6, 0),
                        GracePeriodMinutes = 15
                    }
                );
            }

            context.ShiftTemplates.AddRange(templates);
            await context.SaveChangesAsync();
        }

        if (!await context.LeaveTypes.AnyAsync())
        {
            context.LeaveTypes.AddRange(
                new LeaveType
                {
                    Code = "ANNUAL",
                    Name = "Cuti Tahunan",
                    RequiresQuota = true,
                    DefaultAnnualQuota = 12
                },
                new LeaveType
                {
                    Code = "SICK",
                    Name = "Cuti Sakit",
                    RequiresQuota = false,
                    DefaultAnnualQuota = 0
                },
                new LeaveType
                {
                    Code = "SPECIAL",
                    Name = "Izin Khusus",
                    RequiresQuota = false,
                    DefaultAnnualQuota = 0
                }
            );
            await context.SaveChangesAsync();
        }

        if (!await context.Employees.AnyAsync())
        {
            context.Employees.AddRange(
                new Employee
                {
                    EmployeeCode = "EMP-001",
                    FullName = "Rina Wijaya",
                    Email = "hr.admin@corehris.local",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin123!"),
                    Position = "HR Manager",
                    Role = UserRole.AdminHR,
                    HireDate = new DateOnly(2024, 1, 10),
                    BranchId = jktBranch.Id
                },
                new Employee
                {
                    EmployeeCode = "EMP-002",
                    FullName = "Budi Santoso",
                    Email = "budi.santoso@corehris.local",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Employee123!"),
                    Position = "Operations Staff",
                    Role = UserRole.Employee,
                    HireDate = new DateOnly(2025, 3, 1),
                    BranchId = jktBranch.Id
                },
                new Employee
                {
                    EmployeeCode = "EMP-003",
                    FullName = "Siti Rahma",
                    Email = "siti.rahma@corehris.local",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("Employee123!"),
                    Position = "Regional Coordinator",
                    Role = UserRole.Employee,
                    HireDate = new DateOnly(2025, 6, 15),
                    BranchId = mksBranch.Id
                }
            );
            await context.SaveChangesAsync();
        }

        var currentYear = DateTimeOffset.UtcNow.Year;
        var annualLeave = await context.LeaveTypes.FirstAsync(t => t.Code == "ANNUAL");

        if (!await context.LeaveBalances.AnyAsync(b => b.Year == currentYear))
        {
            var employees = await context.Employees.ToListAsync();

            foreach (var employee in employees)
            {
                context.LeaveBalances.Add(new LeaveBalance
                {
                    EmployeeId = employee.Id,
                    LeaveTypeId = annualLeave.Id,
                    Year = currentYear,
                    AllocatedDays = annualLeave.DefaultAnnualQuota,
                    UsedDays = employee.EmployeeCode == "EMP-002" ? 2 : 0
                });
            }

            await context.SaveChangesAsync();
        }
    }
}
