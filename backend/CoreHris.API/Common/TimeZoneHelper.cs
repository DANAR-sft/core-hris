namespace CoreHris.API.Common;

public static class TimeZoneHelper
{
    public static TimeZoneInfo GetTimeZone(string timeZoneId)
    {
        if (string.IsNullOrWhiteSpace(timeZoneId))
            throw new BusinessRuleException("TimeZoneId cabang tidak boleh kosong.");

        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(timeZoneId);
        }
        catch (TimeZoneNotFoundException)
        {
            throw new BusinessRuleException($"Zona waktu '{timeZoneId}' tidak dikenali.");
        }
    }

    public static DateTimeOffset ConvertLocalToUtc(
        DateOnly date,
        TimeOnly time,
        string timeZoneId)
    {
        var timeZone = GetTimeZone(timeZoneId);

        // WAJIB DateTimeKind.Unspecified agar ConvertTimeToUtc memakai timeZone cabang,
        // bukan zona waktu OS server atau menganggapnya sudah UTC.
        var localDateTime = date.ToDateTime(time, DateTimeKind.Unspecified);
        var utcDateTime = TimeZoneInfo.ConvertTimeToUtc(localDateTime, timeZone);

        return new DateTimeOffset(utcDateTime, TimeSpan.Zero);
    }

    public static (DateTimeOffset StartUtc, DateTimeOffset EndUtc) CalculateShiftWindowUtc(
        DateOnly workDate,
        TimeOnly startTime,
        TimeOnly endTime,
        string timeZoneId)
    {
        var startUtc = ConvertLocalToUtc(workDate, startTime, timeZoneId);

        // Shift lintas tengah malam (mis. 22:00 - 06:00) berakhir keesokan harinya
        var endDate = endTime <= startTime ? workDate.AddDays(1) : workDate;
        var endUtc = ConvertLocalToUtc(endDate, endTime, timeZoneId);

        return (startUtc, endUtc);
    }

    public static DateTimeOffset ToLocalDateTime(DateTimeOffset utcTime, string timeZoneId)
    {
        var timeZone = GetTimeZone(timeZoneId);
        return TimeZoneInfo.ConvertTime(utcTime.ToUniversalTime(), timeZone);
    }
}
