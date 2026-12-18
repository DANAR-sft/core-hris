using CoreHris.API.Domain.Enums;
using CoreHris.API.DTOs.Ess;

namespace CoreHris.API.Services.Interfaces;

public interface ILeaveService
{
    Task<IReadOnlyList<LeaveTypeDto>> GetLeaveTypesAsync(CancellationToken ct = default);
    Task<IReadOnlyList<LeaveBalanceDto>> GetMyBalancesAsync(Guid employeeId, int year, CancellationToken ct = default);
    Task<IReadOnlyList<LeaveRequestDto>> GetMyRequestsAsync(Guid employeeId, LeaveRequestStatus? status, CancellationToken ct = default);
    Task<IReadOnlyList<LeaveRequestDto>> GetAllRequestsAsync(LeaveRequestStatus? status, Guid? branchId, CancellationToken ct = default);

    Task<LeaveRequestDto> SubmitRequestAsync(Guid employeeId, CreateLeaveRequest request, CancellationToken ct = default);
    Task<LeaveRequestDto> CancelRequestAsync(Guid employeeId, Guid requestId, CancellationToken ct = default);
    Task<LeaveRequestDto> ReviewRequestAsync(Guid reviewerId, Guid requestId, ReviewLeaveRequest request, CancellationToken ct = default);
}
