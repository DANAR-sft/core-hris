using CoreHris.API.Common;
using Xunit;

namespace CoreHris.UnitTests;

public class TimeZoneHelperTests
{
    [Theory]
    [InlineData("Asia/Jakarta", 2026, 12, 18, 1, 0)]   // 08:00 WIB (+7) -> 01:00 UTC
    [InlineData("Asia/Makassar", 2026, 12, 18, 0, 0)]  // 08:00 WITA (+8) -> 00:00 UTC
    [InlineData("Asia/Jayapura", 2026, 12, 17, 23, 0)] // 08:00 WIT (+9) -> 23:00 UTC hari sebelumnya
    public void ConvertLocalToUtc_ReturnsExpectedUtcForIndonesianZones(
        string timeZoneId,
        int expectedYear, int expectedMonth, int expectedDay,
        int expectedHour, int expectedMinute)
    {
        var utc = TimeZoneHelper.ConvertLocalToUtc(
            new DateOnly(2026, 12, 18),
            new TimeOnly(8, 0),
            timeZoneId);

        Assert.Equal(TimeSpan.Zero, utc.Offset);
        Assert.Equal(new DateTimeOffset(expectedYear, expectedMonth, expectedDay, expectedHour, expectedMinute, 0, TimeSpan.Zero), utc);
    }

    [Fact]
    public void CalculateShiftWindowUtc_OvernightShift_SpansToNextDay()
    {
        // Shift Malam 22:00 - 06:00 WIB pada 17 Des 2026
        var (startUtc, endUtc) = TimeZoneHelper.CalculateShiftWindowUtc(
            new DateOnly(2026, 12, 17),
            new TimeOnly(22, 0),
            new TimeOnly(6, 0),
            "Asia/Jakarta");

        Assert.Equal(new DateTimeOffset(2026, 12, 17, 15, 0, 0, TimeSpan.Zero), startUtc);
        Assert.Equal(new DateTimeOffset(2026, 12, 17, 23, 0, 0, TimeSpan.Zero), endUtc);
        Assert.Equal(TimeSpan.FromHours(8), endUtc - startUtc);
    }

    [Fact]
    public void GetTimeZone_InvalidId_ThrowsBusinessRuleException()
    {
        Assert.Throws<BusinessRuleException>(() => TimeZoneHelper.GetTimeZone("Mars/Olympus"));
    }
}
