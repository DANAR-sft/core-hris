using CoreHris.API.Common;
using CoreHris.API.Domain.Enums;
using CoreHris.API.DTOs.Ess;
using CoreHris.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CoreHris.API.Controllers.Admin;

[ApiController]
[Route("api/admin/leaves")]
[Authorize(Roles = "AdminHR")]
public class AdminLeavesController(ILeaveService leaveService) : ControllerBase
{
    [HttpGet("requests")]
    [ProducesResponseType<IReadOnlyList<LeaveRequestDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<LeaveRequestDto>>> GetAllRequests(
        [FromQuery] LeaveRequestStatus? status,
        [FromQuery] Guid? branchId,
        CancellationToken ct)
    {
        var result = await leaveService.GetAllRequestsAsync(status, branchId, ct);
        return Ok(result);
    }

    [HttpPost("requests/{requestId:guid}/review")]
    [ProducesResponseType<LeaveRequestDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<LeaveRequestDto>> ReviewRequest(
        Guid requestId,
        [FromBody] ReviewLeaveRequest request,
        CancellationToken ct)
    {
        var result = await leaveService.ReviewRequestAsync(User.GetEmployeeId(), requestId, request, ct);
        return Ok(result);
    }
}
