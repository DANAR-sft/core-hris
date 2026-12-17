using CoreHris.Api.Common;
using CoreHris.Api.Domain.Entities;
using CoreHris.Api.DTOs.Admin;
using CoreHris.Api.DTOs.Ess;
using CoreHris.Api.Services.Implementations;
using CoreHris.UnitTests.Helpers;
using Xunit;

namespace CoreHris.UnitTests;

public class LeaveServiceTests
{
    [Fact]
    public void LeaveBalance_DeductAndRestore_EnforcesInvariants()
    {
        var balance = new LeaveBalance { AllocatedDays = 10, UsedDays = 8 };

        Assert.Throws<InvalidOperationException>(() => balance.Deduct(3));

        balance.Deduct(2);
        Assert.Equal(0, balance.RemainingDays);

        balance.Restore(1);
        Assert.Equal(1, balance.RemainingDays);
        Assert.Throws<InvalidOperationException>(() => balance.Restore(10));
    }

    [Fact]
    public void CalculateTotalDays_ReturnsInclusiveCount_AndValidatesOrder()
    {
        Assert.Equal(1, LeaveService.CalculateTotalDays(new DateOnly(2026, 12, 20), new DateOnly(2026, 12, 20)));
        Assert.Equal(3, LeaveService.CalculateTotalDays(new DateOnly(2026, 12, 22), new DateOnly(2026, 12, 24)));
        Assert.Throws<BusinessRuleException>(() =>
            LeaveService.CalculateTotalDays(new DateOnly(2026, 12, 24), new DateOnly(2026, 12, 22)));
    }

    [Fact]
    public async Task SubmitRequestAsync_PreventsDoubleBookingPendingQuota()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var fakeClock = new FakeDateTimeProvider(new DateTimeOffset(2026, 12, 1, 2, 0, 0, TimeSpan.Zero));
        var leaveService = new LeaveService(context, fakeClock);

        // Sisa kuota Budi = 10 hari. Ajukan 7 hari dulu -> Pending (available tersisa 3 hari)
        await leaveService.SubmitRequestAsync(seed.Budi.Id, new CreateLeaveRequest(
            seed.AnnualLeave.Id, new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 7), "Liburan keluarga"));

        // Ajukan 4 hari lagi (tanggal tidak bentrok, tapi melebihi available 3 hari)
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            leaveService.SubmitRequestAsync(seed.Budi.Id, new CreateLeaveRequest(
                seed.AnnualLeave.Id, new DateOnly(2026, 12, 14), new DateOnly(2026, 12, 17), "Urusan rumah")));
    }

    [Fact]
    public async Task SubmitRequestAsync_CrossYear_ThrowsBusinessRuleException()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var fakeClock = new FakeDateTimeProvider(new DateTimeOffset(2026, 12, 1, 2, 0, 0, TimeSpan.Zero));
        var leaveService = new LeaveService(context, fakeClock);

        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            leaveService.SubmitRequestAsync(seed.Budi.Id, new CreateLeaveRequest(
                seed.AnnualLeave.Id, new DateOnly(2026, 12, 30), new DateOnly(2027, 1, 2), "Tahun baru")));
    }

    [Fact]
    public async Task ReviewRequestAsync_ApproveDeductsQuota_AndLocksFinalStatus()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var fakeClock = new FakeDateTimeProvider(new DateTimeOffset(2026, 12, 1, 2, 0, 0, TimeSpan.Zero));
        var leaveService = new LeaveService(context, fakeClock);

        var submitted = await leaveService.SubmitRequestAsync(seed.Budi.Id, new CreateLeaveRequest(
            seed.AnnualLeave.Id, new DateOnly(2026, 12, 22), new DateOnly(2026, 12, 24), "Cuti keluarga"));

        var approved = await leaveService.ReviewRequestAsync(
            seed.Admin.Id, submitted.Id, new ReviewLeaveRequest(true, "Disetujui"));

        Assert.Equal("Approved", approved.Status);

        var updatedBalances = await leaveService.GetMyBalancesAsync(seed.Budi.Id, 2026);
        var annualBalance = Assert.Single(updatedBalances);
        Assert.Equal(5, annualBalance.UsedDays);       // 2 awal + 3 hari baru
        Assert.Equal(7, annualBalance.RemainingDays);  // 12 - 5

        // Pengajuan yang sudah Approved tidak boleh ditolak ulang
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            leaveService.ReviewRequestAsync(
                seed.Admin.Id, submitted.Id, new ReviewLeaveRequest(false, "Batal")));
    }

    [Fact]
    public async Task ReviewRequestAsync_ApproveWithExistingShift_ThrowsConflict()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var shiftService = new ShiftSchedulingService(context);
        var fakeClock = new FakeDateTimeProvider(new DateTimeOffset(2026, 12, 1, 2, 0, 0, TimeSpan.Zero));
        var leaveService = new LeaveService(context, fakeClock);

        await shiftService.AssignShiftAsync(new AssignShiftRequest(
            seed.Budi.Id, seed.MorningJkt.Id, new DateOnly(2026, 12, 22), null));

        var submitted = await leaveService.SubmitRequestAsync(seed.Budi.Id, new CreateLeaveRequest(
            seed.AnnualLeave.Id, new DateOnly(2026, 12, 22), new DateOnly(2026, 12, 23), "Cuti mendadak"));

        await Assert.ThrowsAsync<ConflictException>(() =>
            leaveService.ReviewRequestAsync(
                seed.Admin.Id, submitted.Id, new ReviewLeaveRequest(true, "Coba approve")));
    }
}
