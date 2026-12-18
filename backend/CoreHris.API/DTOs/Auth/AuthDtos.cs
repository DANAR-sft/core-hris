namespace CoreHris.API.DTOs.Auth;

public record LoginRequest(string Email, string Password);

public record UserProfileDto(
    Guid Id,
    string EmployeeCode,
    string FullName,
    string Email,
    string Position,
    string Role,
    Guid BranchId,
    string BranchName,
    string TimeZoneId);

public record AuthResponse(
    string AccessToken,
    DateTimeOffset ExpiresAtUtc,
    UserProfileDto User);
