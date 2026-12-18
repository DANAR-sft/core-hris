using CoreHris.API.Common;
using CoreHris.API.Domain.Enums;
using CoreHris.API.DTOs.Ess;
using CoreHris.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CoreHris.API.Controllers.Ess;

[ApiController]
[Route("api/ess/leaves")]
[Authorize(Roles = "Employee,AdminHR")]
public class EssLeavesController(
    ILeaveService leaveService,
    IDateTimeProvider dateTimeProvider) : ControllerBase
{
    [HttpGet("types")]
    [ProducesResponseType<IReadOnlyList<LeaveTypeDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaveTypeDto>>> GetLeaveTypes(CancellationToken ct)
    {
        return Ok(await leaveService.GetLeaveTypesAsync(ct));
    }

    [HttpGet("balances")]
    [ProducesResponseType<IReadOnlyList<LeaveBalanceDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaveBalanceDto>>> GetMyBalances(
        [FromQuery] int? year,
        CancellationToken ct)
    {
        var localYear = TimeZoneHelper.ToLocalDateTime(dateTimeProvider.UtcNow, User.GetTimeZoneId()).Year;
        var result = await leaveService.GetMyBalancesAsync(User.GetEmployeeId(), year ?? localYear, ct);
        return Ok(result);
    }

    [HttpGet("requests")]
    [ProducesResponseType<IReadOnlyList<LeaveRequestDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaveRequestDto>>> GetMyRequests(
        [FromQuery] LeaveRequestStatus? status,
        CancellationToken ct)
    {
        var result = await leaveService.GetMyRequestsAsync(User.GetEmployeeId(), status, ct);
        return Ok(result);
    }

    [HttpPost("requests")]
    [ProducesResponseType<LeaveRequestDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<LeaveRequestDto>> SubmitRequest(
        [FromBody] CreateLeaveRequest request,
        CancellationToken ct)
    {
        var result = await leaveService.SubmitRequestAsync(User.GetEmployeeId(), request, ct);
        return StatusCode(StatusCodes.Status201Created, result);
    }

    [HttpPost("requests/{requestId:guid}/cancel")]
    [ProducesResponseType<LeaveRequestDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<LeaveRequestDto>> CancelRequest(
        Guid requestId,
        CancellationToken ct)
    {
        var result = await leaveService.CancelRequestAsync(User.GetEmployeeId(), requestId, ct);
        return Ok(result);
    }
}
