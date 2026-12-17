using CoreHris.Api.Domain.Enums;
using CoreHris.Api.DTOs.Ess;

namespace CoreHris.Api.Services.Interfaces;

public interface IAttendanceService
{
    Task<AttendanceLogDto> ClockInAsync(Guid employeeId, ClockInRequest request, CancellationToken ct = default);
    Task<AttendanceLogDto> ClockOutAsync(Guid employeeId, ClockOutRequest request, CancellationToken ct = default);
    Task<IReadOnlyList<AttendanceLogDto>> GetMyLogsAsync(Guid employeeId, DateOnly from, DateOnly to, CancellationToken ct = default);
    Task<IReadOnlyList<AttendanceLogDto>> GetAdminLogsAsync(DateOnly from, DateOnly to, Guid? branchId, AttendanceStatus? status, CancellationToken ct = default);
}
