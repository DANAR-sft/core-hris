using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

namespace CoreHris.Api.Common;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetEmployeeId(this ClaimsPrincipal user)
    {
        var raw = user.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? user.FindFirstValue(JwtRegisteredClaimNames.Sub);

        if (!Guid.TryParse(raw, out var employeeId))
            throw new UnauthorizedException("Token tidak memuat identitas karyawan yang valid.");

        return employeeId;
    }

    public static string GetTimeZoneId(this ClaimsPrincipal user)
    {
        return user.FindFirstValue("timezone_id") ?? "Asia/Jakarta";
    }
}
