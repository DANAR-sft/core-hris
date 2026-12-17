using CoreHris.Api.Common;
using CoreHris.Api.DTOs.Admin;
using CoreHris.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CoreHris.Api.Controllers.Admin;

[ApiController]
[Route("api/admin/shifts")]
[Authorize(Roles = "AdminHR")]
public class AdminShiftsController(
    IShiftSchedulingService shiftService,
    IDateTimeProvider dateTimeProvider) : ControllerBase
{
    [HttpGet("templates")]
    [ProducesResponseType<IReadOnlyList<ShiftTemplateDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ShiftTemplateDto>>> GetTemplates(
        [FromQuery] Guid? branchId,
        CancellationToken ct)
    {
        return Ok(await shiftService.GetTemplatesAsync(branchId, ct));
    }

    [HttpPost("templates")]
    [ProducesResponseType<ShiftTemplateDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<ShiftTemplateDto>> CreateTemplate(
        [FromBody] CreateShiftTemplateRequest request,
        CancellationToken ct)
    {
        var result = await shiftService.CreateTemplateAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpGet("assignments")]
    [ProducesResponseType<IReadOnlyList<ShiftAssignmentDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ShiftAssignmentDto>>> GetAssignments(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] Guid? employeeId,
        [FromQuery] Guid? branchId,
        CancellationToken ct)
    {
        var localToday = DateOnly.FromDateTime(
            TimeZoneHelper.ToLocalDateTime(dateTimeProvider.UtcNow, User.GetTimeZoneId()).DateTime);

        var start = from ?? new DateOnly(localToday.Year, localToday.Month, 1);
        var end = to ?? start.AddMonths(1).AddDays(-1);

        var result = await shiftService.GetAssignmentsAsync(start, end, employeeId, branchId, ct);
        return Ok(result);
    }

    [HttpPost("assignments")]
    [ProducesResponseType<ShiftAssignmentDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ShiftAssignmentDto>> AssignShift(
        [FromBody] AssignShiftRequest request,
        CancellationToken ct)
    {
        var result = await shiftService.AssignShiftAsync(request, ct);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpDelete("assignments/{assignmentId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteAssignment(Guid assignmentId, CancellationToken ct)
    {
        await shiftService.DeleteAssignmentAsync(assignmentId, ct);
        return NoContent();
    }
}
