using CoreHris.API.DTOs.Admin;

namespace CoreHris.API.Services.Interfaces;

public interface IShiftSchedulingService
{
    Task<IReadOnlyList<ShiftTemplateDto>> GetTemplatesAsync(Guid? branchId, CancellationToken ct = default);
    Task<ShiftTemplateDto> CreateTemplateAsync(CreateShiftTemplateRequest request, CancellationToken ct = default);

    Task<IReadOnlyList<ShiftAssignmentDto>> GetAssignmentsAsync(
        DateOnly from,
        DateOnly to,
        Guid? employeeId = null,
        Guid? branchId = null,
        CancellationToken ct = default);

    Task<ShiftAssignmentDto> AssignShiftAsync(AssignShiftRequest request, CancellationToken ct = default);
    Task DeleteAssignmentAsync(Guid assignmentId, CancellationToken ct = default);
}
