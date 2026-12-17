using CoreHris.Api.Common;
using CoreHris.Api.Data;
using CoreHris.Api.Domain.Entities;
using CoreHris.Api.Domain.Enums;
using CoreHris.Api.DTOs.Admin;
using CoreHris.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CoreHris.Api.Services.Implementations;

public class ShiftSchedulingService(AppDbContext context) : IShiftSchedulingService
{
    public async Task<IReadOnlyList<ShiftTemplateDto>> GetTemplatesAsync(Guid? branchId, CancellationToken ct = default)
    {
        var query = context.ShiftTemplates
            .AsNoTracking()
            .Include(t => t.Branch)
            .AsQueryable();

        if (branchId.HasValue)
            query = query.Where(t => t.BranchId == branchId.Value);

        var templates = await query
            .OrderBy(t => t.Branch.Code)
            .ThenBy(t => t.StartTime)
            .ToListAsync(ct);

        return templates.Select(MapTemplate).ToList();
    }

    public async Task<ShiftTemplateDto> CreateTemplateAsync(CreateShiftTemplateRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(code) || string.IsNullOrWhiteSpace(request.Name))
            throw new BusinessRuleException("Kode dan nama template shift wajib diisi.");

        if (request.StartTime == request.EndTime)
            throw new BusinessRuleException("Jam mulai dan jam selesai shift tidak boleh sama.");

        if (request.GracePeriodMinutes is < 0 or > 180)
            throw new BusinessRuleException("Toleransi keterlambatan harus antara 0 hingga 180 menit.");

        var branch = await context.Branches.FirstOrDefaultAsync(b => b.Id == request.BranchId, ct)
            ?? throw new NotFoundException("Cabang tidak ditemukan.");

        var duplicateCode = await context.ShiftTemplates
            .AnyAsync(t => t.BranchId == request.BranchId && t.Code == code, ct);

        if (duplicateCode)
            throw new ConflictException($"Template shift dengan kode '{code}' sudah ada di cabang {branch.Name}.");

        var template = new ShiftTemplate
        {
            BranchId = request.BranchId,
            Branch = branch,
            Code = code,
            Name = request.Name.Trim(),
            StartTime = request.StartTime,
            EndTime = request.EndTime,
            GracePeriodMinutes = request.GracePeriodMinutes,
            IsActive = true
        };

        context.ShiftTemplates.Add(template);
        await context.SaveChangesAsync(ct);

        return MapTemplate(template);
    }

    public async Task<IReadOnlyList<ShiftAssignmentDto>> GetAssignmentsAsync(
        DateOnly from,
        DateOnly to,
        Guid? employeeId = null,
        Guid? branchId = null,
        CancellationToken ct = default)
    {
        if (to < from)
            throw new BusinessRuleException("Tanggal akhir tidak boleh lebih kecil dari tanggal awal.");

        var query = context.ShiftAssignments
            .AsNoTracking()
            .Include(a => a.Employee).ThenInclude(e => e.Branch)
            .Include(a => a.ShiftTemplate)
            .Include(a => a.AttendanceLog)
            .Where(a => a.WorkDate >= from && a.WorkDate <= to);

        if (employeeId.HasValue)
            query = query.Where(a => a.EmployeeId == employeeId.Value);

        if (branchId.HasValue)
            query = query.Where(a => a.Employee.BranchId == branchId.Value);

        var assignments = await query
            .OrderBy(a => a.ScheduledStartUtc)
            .ThenBy(a => a.Employee.FullName)
            .ToListAsync(ct);

        return assignments.Select(MapAssignment).ToList();
    }

    public async Task<ShiftAssignmentDto> AssignShiftAsync(AssignShiftRequest request, CancellationToken ct = default)
    {
        var employee = await context.Employees
            .Include(e => e.Branch)
            .FirstOrDefaultAsync(e => e.Id == request.EmployeeId && e.IsActive, ct)
            ?? throw new NotFoundException("Karyawan aktif tidak ditemukan.");

        var template = await context.ShiftTemplates
            .FirstOrDefaultAsync(t => t.Id == request.ShiftTemplateId && t.IsActive, ct)
            ?? throw new NotFoundException("Template shift aktif tidak ditemukan.");

        if (template.BranchId != employee.BranchId)
            throw new BusinessRuleException(
                $"Template shift ini bukan milik cabang karyawan ({employee.Branch.Name}).");

        // Konversi waktu lokal cabang ke UTC (otomatis +1 hari jika overnight)
        var (startUtc, endUtc) = TimeZoneHelper.CalculateShiftWindowUtc(
            request.WorkDate,
            template.StartTime,
            template.EndTime,
            employee.Branch.TimeZoneId);

        // 1. Cek bentrok dengan jadwal shift lain (akurat untuk lintas tengah malam!)
        var conflictingShift = await context.ShiftAssignments
            .AsNoTracking()
            .Include(a => a.ShiftTemplate)
            .FirstOrDefaultAsync(a =>
                a.EmployeeId == employee.Id &&
                a.ScheduledStartUtc < endUtc &&
                a.ScheduledEndUtc > startUtc, ct);

        if (conflictingShift is not null)
        {
            var conflictStartLocal = TimeZoneHelper.ToLocalDateTime(
                conflictingShift.ScheduledStartUtc, employee.Branch.TimeZoneId);
            var conflictEndLocal = TimeZoneHelper.ToLocalDateTime(
                conflictingShift.ScheduledEndUtc, employee.Branch.TimeZoneId);

            throw new ConflictException(
                $"Jadwal bentrok dengan {conflictingShift.ShiftTemplate.Name} " +
                $"({conflictStartLocal:dd MMM HH:mm} - {conflictEndLocal:dd MMM HH:mm}).");
        }

        // 2. Cek apakah karyawan sedang cuti yang sudah disetujui pada tanggal mulai shift
        var hasApprovedLeave = await context.LeaveRequests
            .AnyAsync(r =>
                r.EmployeeId == employee.Id &&
                r.Status == LeaveRequestStatus.Approved &&
                r.StartDate <= request.WorkDate &&
                r.EndDate >= request.WorkDate, ct);

        if (hasApprovedLeave)
            throw new ConflictException(
                $"Tidak dapat menjadwalkan shift karena karyawan sedang cuti yang disetujui pada {request.WorkDate:dd MMM yyyy}.");

        var assignment = new ShiftAssignment
        {
            EmployeeId = employee.Id,
            Employee = employee,
            ShiftTemplateId = template.Id,
            ShiftTemplate = template,
            WorkDate = request.WorkDate,
            ScheduledStartUtc = startUtc,
            ScheduledEndUtc = endUtc,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim()
        };

        context.ShiftAssignments.Add(assignment);
        await context.SaveChangesAsync(ct);

        return MapAssignment(assignment);
    }

    public async Task DeleteAssignmentAsync(Guid assignmentId, CancellationToken ct = default)
    {
        var assignment = await context.ShiftAssignments
            .Include(a => a.AttendanceLog)
            .FirstOrDefaultAsync(a => a.Id == assignmentId, ct)
            ?? throw new NotFoundException("Jadwal shift tidak ditemukan.");

        if (assignment.AttendanceLog is not null)
            throw new ConflictException("Jadwal shift tidak dapat dihapus karena sudah memiliki data absensi.");

        context.ShiftAssignments.Remove(assignment);
        await context.SaveChangesAsync(ct);
    }

    private static ShiftTemplateDto MapTemplate(ShiftTemplate t) => new(
        t.Id,
        t.BranchId,
        t.Branch.Name,
        t.Branch.TimeZoneId,
        t.Code,
        t.Name,
        t.StartTime,
        t.EndTime,
        t.GracePeriodMinutes,
        t.IsOvernight(),
        t.IsActive);

    private static ShiftAssignmentDto MapAssignment(ShiftAssignment a)
    {
        var tz = a.Employee.Branch.TimeZoneId;
        return new ShiftAssignmentDto(
            a.Id,
            a.EmployeeId,
            a.Employee.EmployeeCode,
            a.Employee.FullName,
            a.Employee.BranchId,
            a.Employee.Branch.Name,
            tz,
            a.ShiftTemplateId,
            a.ShiftTemplate.Code,
            a.ShiftTemplate.Name,
            a.WorkDate,
            a.ScheduledStartUtc,
            a.ScheduledEndUtc,
            TimeZoneHelper.ToLocalDateTime(a.ScheduledStartUtc, tz),
            TimeZoneHelper.ToLocalDateTime(a.ScheduledEndUtc, tz),
            a.ShiftTemplate.IsOvernight(),
            a.ShiftTemplate.GracePeriodMinutes,
            a.Notes,
            a.AttendanceLog?.Status.ToString(),
            a.AttendanceLog is not null,
            a.AttendanceLog?.ClockOutUtc is not null);
    }
}
