using CoreHris.Api.DTOs.Auth;

namespace CoreHris.Api.Services.Interfaces;

public interface IAuthService
{
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<UserProfileDto> GetProfileAsync(Guid employeeId, CancellationToken ct = default);
}
