using CoreHris.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CoreHris.Api.Controllers.Admin;

public record BranchLookupDto(Guid Id, string Code, string Name, string TimeZoneId);
public record EmployeeLookupDto(Guid Id, string EmployeeCode, string FullName, string Position, Guid BranchId, string BranchName, string TimeZoneId);

[ApiController]
[Route("api/admin/reference")]
[Authorize(Roles = "AdminHR")]
public class AdminReferenceController(AppDbContext context) : ControllerBase
{
    [HttpGet("branches")]
    public async Task<ActionResult<IReadOnlyList<BranchLookupDto>>> GetBranches(CancellationToken ct)
    {
        var branches = await context.Branches
            .AsNoTracking()
            .OrderBy(b => b.Code)
            .Select(b => new BranchLookupDto(b.Id, b.Code, b.Name, b.TimeZoneId))
            .ToListAsync(ct);

        return Ok(branches);
    }

    [HttpGet("employees")]
    public async Task<ActionResult<IReadOnlyList<EmployeeLookupDto>>> GetEmployees(
        [FromQuery] Guid? branchId,
        CancellationToken ct)
    {
        var query = context.Employees
            .AsNoTracking()
            .Where(e => e.IsActive);

        if (branchId.HasValue)
            query = query.Where(e => e.BranchId == branchId.Value);

        var employees = await query
            .OrderBy(e => e.EmployeeCode)
            .Select(e => new EmployeeLookupDto(
                e.Id,
                e.EmployeeCode,
                e.FullName,
                e.Position,
                e.BranchId,
                e.Branch.Name,
                e.Branch.TimeZoneId))
            .ToListAsync(ct);

        return Ok(employees);
    }
}
