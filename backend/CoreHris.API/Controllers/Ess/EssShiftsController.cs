using CoreHris.Api.Common;
using CoreHris.Api.DTOs.Admin;
using CoreHris.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CoreHris.Api.Controllers.Ess;

[ApiController]
[Route("api/ess/shifts")]
[Authorize(Roles = "Employee,AdminHR")]
public class EssShiftsController(
    IShiftSchedulingService shiftService,
    IDateTimeProvider dateTimeProvider) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<ShiftAssignmentDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ShiftAssignmentDto>>> GetMyShifts(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        CancellationToken ct)
    {
        var employeeId = User.GetEmployeeId();
        var localToday = DateOnly.FromDateTime(
            TimeZoneHelper.ToLocalDateTime(dateTimeProvider.UtcNow, User.GetTimeZoneId()).DateTime);

        var start = from ?? new DateOnly(localToday.Year, localToday.Month, 1);
        var end = to ?? start.AddMonths(1).AddDays(-1);

        var result = await shiftService.GetAssignmentsAsync(start, end, employeeId: employeeId, ct: ct);
        return Ok(result);
    }
}
