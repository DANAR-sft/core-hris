using CoreHris.API.Common;
using CoreHris.API.DTOs.Ess;
using CoreHris.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CoreHris.API.Controllers.Ess;

[ApiController]
[Route("api/ess/attendance")]
[Authorize(Roles = "Employee,AdminHR")]
public class EssAttendanceController(
    IAttendanceService attendanceService,
    IDateTimeProvider dateTimeProvider) : ControllerBase
{
    [HttpPost("clock-in")]
    [ProducesResponseType<AttendanceLogDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AttendanceLogDto>> ClockIn(
        [FromBody] ClockInRequest request,
        CancellationToken ct)
    {
        var result = await attendanceService.ClockInAsync(User.GetEmployeeId(), request, ct);
        return Ok(result);
    }

    [HttpPost("clock-out")]
    [ProducesResponseType<AttendanceLogDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AttendanceLogDto>> ClockOut(
        [FromBody] ClockOutRequest request,
        CancellationToken ct)
    {
        var result = await attendanceService.ClockOutAsync(User.GetEmployeeId(), request, ct);
        return Ok(result);
    }

    [HttpGet]
    [ProducesResponseType<IReadOnlyList<AttendanceLogDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AttendanceLogDto>>> GetMyLogs(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken ct)
    {
        var localToday = DateOnly.FromDateTime(
            TimeZoneHelper.ToLocalDateTime(dateTimeProvider.UtcNow, User.GetTimeZoneId()).DateTime);

        var start = from ?? new DateOnly(localToday.Year, localToday.Month, 1);
        var end = to ?? start.AddMonths(1).AddDays(-1);

        var result = await attendanceService.GetMyLogsAsync(User.GetEmployeeId(), start, end, ct);
        return Ok(result);
    }
}
