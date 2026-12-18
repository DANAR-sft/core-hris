using CoreHris.API.Common;
using CoreHris.API.Domain.Entities;
using CoreHris.API.Domain.Enums;
using CoreHris.API.DTOs.Admin;
using CoreHris.API.Services.Implementations;
using CoreHris.UnitTests.Helpers;
using Xunit;

namespace CoreHris.UnitTests;

public class ShiftSchedulingServiceTests
{
    [Fact]
    public async Task AssignShiftAsync_OvernightConflictsWithNextMorningEarlyShift_ThrowsConflict()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var service = new ShiftSchedulingService(context);

        // 17 Des: Shift Malam 22:00 - 06:00 WIB (berakhir 18 Des jam 06:00 WIB)
        await service.AssignShiftAsync(new AssignShiftRequest(
            seed.Budi.Id, seed.NightJkt.Id, new DateOnly(2026, 12, 17), null));

        // 18 Des: Shift Subuh 05:00 - 13:00 WIB -> bentrok 1 jam (05:00 - 06:00 WIB)
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.AssignShiftAsync(new AssignShiftRequest(
                seed.Budi.Id, seed.EarlyJkt.Id, new DateOnly(2026, 12, 18), null)));
    }

    [Fact]
    public async Task AssignShiftAsync_BackToBackShifts_Succeeds()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var service = new ShiftSchedulingService(context);

        // Shift Siang 14:00 - 22:00, lanjut tepat di jam 22:00 - 06:00 (tidak overlap)
        await service.AssignShiftAsync(new AssignShiftRequest(
            seed.Budi.Id, seed.AfternoonJkt.Id, new DateOnly(2026, 12, 17), null));

        var second = await service.AssignShiftAsync(new AssignShiftRequest(
            seed.Budi.Id, seed.NightJkt.Id, new DateOnly(2026, 12, 17), null));

        Assert.True(second.IsOvernight);
    }

    [Fact]
    public async Task AssignShiftAsync_DifferentBranchTemplate_ThrowsBusinessRuleException()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var service = new ShiftSchedulingService(context);

        // Budi di cabang Jakarta tidak boleh memakai template shift Makassar
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            service.AssignShiftAsync(new AssignShiftRequest(
                seed.Budi.Id, seed.MorningMks.Id, new DateOnly(2026, 12, 18), null)));
    }

    [Fact]
    public async Task AssignShiftAsync_DuringApprovedLeave_ThrowsConflict()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);

        context.LeaveRequests.Add(new LeaveRequest
        {
            EmployeeId = seed.Budi.Id,
            LeaveTypeId = seed.AnnualLeave.Id,
            StartDate = new DateOnly(2026, 12, 21),
            EndDate = new DateOnly(2026, 12, 23),
            TotalDays = 3,
            Reason = "Cuti akhir tahun",
            Status = LeaveRequestStatus.Approved
        });
        await context.SaveChangesAsync();

        var service = new ShiftSchedulingService(context);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.AssignShiftAsync(new AssignShiftRequest(
                seed.Budi.Id, seed.MorningJkt.Id, new DateOnly(2026, 12, 22), null)));
    }
}
