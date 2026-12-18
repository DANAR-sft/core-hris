using CoreHris.API.Common;
using CoreHris.API.Domain.Enums;
using CoreHris.API.DTOs.Admin;
using CoreHris.API.DTOs.Ess;
using CoreHris.API.Services.Implementations;
using CoreHris.UnitTests.Helpers;
using Xunit;

namespace CoreHris.UnitTests;

public class AttendanceServiceTests
{
    [Theory]
    [InlineData(-10, 0, AttendanceStatus.OnTime)] // Datang 10 menit lebih awal
    [InlineData(0, 0, AttendanceStatus.OnTime)]   // Tepat waktu
    [InlineData(15, 0, AttendanceStatus.OnTime)]  // Tepat di batas grace period 15 menit
    [InlineData(16, 16, AttendanceStatus.Late)]   // Lewat 1 menit dari batas -> dihitung penuh dari jadwal
    [InlineData(25, 25, AttendanceStatus.Late)]   // Terlambat 25 menit
    public void CalculateLateness_AppliesGracePeriodCorrectly(
        int offsetMinutes,
        int expectedLateMinutes,
        AttendanceStatus expectedStatus)
    {
        var scheduledStart = new DateTimeOffset(2026, 12, 18, 1, 0, 0, TimeSpan.Zero); // 08:00 WIB
        var clockIn = scheduledStart.AddMinutes(offsetMinutes);

        var (lateMinutes, status) = AttendanceService.CalculateLateness(scheduledStart, clockIn, gracePeriodMinutes: 15);

        Assert.Equal(expectedLateMinutes, lateMinutes);
        Assert.Equal(expectedStatus, status);
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(30, 0)]  // Pulang lembur
    [InlineData(-45, 45)] // Pulang 45 menit lebih cepat
    public void CalculateEarlyLeaveMinutes_ReturnsExpectedValue(int offsetFromEndMinutes, int expectedEarlyMinutes)
    {
        var scheduledEnd = new DateTimeOffset(2026, 12, 18, 9, 0, 0, TimeSpan.Zero); // 16:00 WIB
        var clockOut = scheduledEnd.AddMinutes(offsetFromEndMinutes);

        Assert.Equal(expectedEarlyMinutes, AttendanceService.CalculateEarlyLeaveMinutes(scheduledEnd, clockOut));
    }

    [Fact]
    public async Task ClockInAsync_UsesFakeClock_AndPreventsIdorAndDoubleClockIn()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var shiftService = new ShiftSchedulingService(context);

        var shift = await shiftService.AssignShiftAsync(new AssignShiftRequest(
            seed.Budi.Id, seed.MorningJkt.Id, new DateOnly(2026, 12, 18), null));

        // 08:20 WIB = 01:20 UTC (grace 15 menit -> terlambat 20 menit)
        var fakeClock = new FakeDateTimeProvider(new DateTimeOffset(2026, 12, 18, 1, 20, 0, TimeSpan.Zero));
        var attendanceService = new AttendanceService(context, fakeClock);

        // Siti (karyawan lain) tidak boleh clock-in ke jadwal Budi
        await Assert.ThrowsAsync<NotFoundException>(() =>
            attendanceService.ClockInAsync(seed.Siti.Id, new ClockInRequest(shift.Id, null)));

        // Clock-in pertama oleh Budi
        var log = await attendanceService.ClockInAsync(seed.Budi.Id, new ClockInRequest(shift.Id, "Macet"));
        Assert.Equal("Late", log.Status);
        Assert.Equal(20, log.LateMinutes);

        // Clock-in kedua pada shift yang sama harus ditolak
        await Assert.ThrowsAsync<ConflictException>(() =>
            attendanceService.ClockInAsync(seed.Budi.Id, new ClockInRequest(shift.Id, null)));
    }

    [Fact]
    public async Task ClockInAsync_TooEarlyBeforeShift_ThrowsBusinessRuleException()
    {
        await using var context = TestDbFactory.CreateContext();
        var seed = await TestDbFactory.SeedBasicAsync(context);
        var shiftService = new ShiftSchedulingService(context);

        var shift = await shiftService.AssignShiftAsync(new AssignShiftRequest(
            seed.Budi.Id, seed.MorningJkt.Id, new DateOnly(2026, 12, 18), null));

        // 05:30 WIB = 2 jam 30 menit sebelum Shift Pagi 08:00 WIB
        var fakeClock = new FakeDateTimeProvider(new DateTimeOffset(2026, 12, 17, 22, 30, 0, TimeSpan.Zero));
        var attendanceService = new AttendanceService(context, fakeClock);

        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            attendanceService.ClockInAsync(seed.Budi.Id, new ClockInRequest(shift.Id, null)));
    }
}
