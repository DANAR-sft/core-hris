using CoreHris.API.DTOs.Auth;

namespace CoreHris.API.Services.Interfaces;

public interface IAuthService
{
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<UserProfileDto> GetProfileAsync(Guid employeeId, CancellationToken ct = default);
}
