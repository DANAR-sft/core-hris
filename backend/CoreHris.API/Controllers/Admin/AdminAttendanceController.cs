using CoreHris.Api.Common;
using CoreHris.Api.Domain.Enums;
using CoreHris.Api.DTOs.Ess;
using CoreHris.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CoreHris.Api.Controllers.Admin;

[ApiController]
[Route("api/admin/attendance")]
[Authorize(Roles = "AdminHR")]
public class AdminAttendanceController(
    IAttendanceService attendanceService,
    IDateTimeProvider dateTimeProvider) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<AttendanceLogDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AttendanceLogDto>>> GetLogs(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] Guid? branchId,
        [FromQuery] AttendanceStatus? status,
        CancellationToken ct)
    {
        var localToday = DateOnly.FromDateTime(
            TimeZoneHelper.ToLocalDateTime(dateTimeProvider.UtcNow, User.GetTimeZoneId()).DateTime);

        var start = from ?? new DateOnly(localToday.Year, localToday.Month, 1);
        var end = to ?? start.AddMonths(1).AddDays(-1);

        var result = await attendanceService.GetAdminLogsAsync(start, end, branchId, status, ct);
        return Ok(result);
    }
}
