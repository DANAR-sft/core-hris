using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using CoreHris.Api.Common;
using CoreHris.Api.Data;
using CoreHris.Api.Domain.Entities;
using CoreHris.Api.DTOs.Auth;
using CoreHris.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace CoreHris.Api.Services.Implementations;

public class AuthService(
    AppDbContext context,
    IOptions<JwtOptions> jwtOptions,
    IDateTimeProvider dateTimeProvider) : IAuthService
{
    private readonly JwtOptions _jwt = jwtOptions.Value;

    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
            throw new BusinessRuleException("Email dan password wajib diisi.");

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var employee = await context.Employees
            .Include(e => e.Branch)
            .FirstOrDefaultAsync(e => e.Email.ToLower() == normalizedEmail, ct);

        if (employee is null || !employee.IsActive || !BCrypt.Net.BCrypt.Verify(request.Password, employee.PasswordHash))
            throw new UnauthorizedException("Email atau password salah.");

        var now = dateTimeProvider.UtcNow;
        var expiresAtUtc = now.AddMinutes(_jwt.ExpiryMinutes);

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, employee.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Sub, employee.Id.ToString()),
            new Claim(ClaimTypes.Email, employee.Email),
            new Claim(ClaimTypes.Name, employee.FullName),
            new Claim(ClaimTypes.Role, employee.Role.ToString()),
            new Claim("employee_code", employee.EmployeeCode),
            new Claim("branch_id", employee.BranchId.ToString()),
            new Claim("timezone_id", employee.Branch.TimeZoneId)
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.Key));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _jwt.Issuer,
            audience: _jwt.Audience,
            claims: claims,
            notBefore: now.UtcDateTime,
            expires: expiresAtUtc.UtcDateTime,
            signingCredentials: credentials);

        var accessToken = new JwtSecurityTokenHandler().WriteToken(token);

        return new AuthResponse(accessToken, expiresAtUtc, MapProfile(employee));
    }

    public async Task<UserProfileDto> GetProfileAsync(Guid employeeId, CancellationToken ct = default)
    {
        var employee = await context.Employees
            .AsNoTracking()
            .Include(e => e.Branch)
            .FirstOrDefaultAsync(e => e.Id == employeeId && e.IsActive, ct)
            ?? throw new NotFoundException("Data karyawan tidak ditemukan.");

        return MapProfile(employee);
    }

    private static UserProfileDto MapProfile(Employee e) => new(
        e.Id,
        e.EmployeeCode,
        e.FullName,
        e.Email,
        e.Position,
        e.Role.ToString(),
        e.BranchId,
        e.Branch.Name,
        e.Branch.TimeZoneId);
}
