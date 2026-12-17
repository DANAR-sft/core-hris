using CoreHris.Api.Common;
using CoreHris.Api.Data;
using CoreHris.Api.Domain.Entities;
using CoreHris.Api.Domain.Enums;
using CoreHris.Api.DTOs.Ess;
using CoreHris.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CoreHris.Api.Services.Implementations;

public class AttendanceService(
    AppDbContext context,
    IDateTimeProvider dateTimeProvider) : IAttendanceService
{
    private static readonly TimeSpan EarliestClockInBeforeShift = TimeSpan.FromHours(2);

    // Method static murni agar mudah diuji langsung di xUnit (Fase 4)
    public static (int LateMinutes, AttendanceStatus Status) CalculateLateness(
        DateTimeOffset scheduledStartUtc,
        DateTimeOffset clockInUtc,
        int gracePeriodMinutes)
    {
        var graceLimitUtc = scheduledStartUtc.AddMinutes(gracePeriodMinutes);

        if (clockInUtc <= graceLimitUtc)
            return (0, AttendanceStatus.OnTime);

        // Aturan HRIS: jika melewati toleransi, keterlambatan dihitung penuh dari jam masuk jadwal.
        // Contoh: jadwal 08:00, toleransi 15 menit -> absen 08:12 = 0 mnt (OnTime), absen 08:20 = 20 mnt (Late).
        var lateMinutes = (int)Math.Floor((clockInUtc - scheduledStartUtc).TotalMinutes);
        return (Math.Max(1, lateMinutes), AttendanceStatus.Late);
    }

    public static int CalculateEarlyLeaveMinutes(
        DateTimeOffset scheduledEndUtc,
        DateTimeOffset clockOutUtc)
    {
        if (clockOutUtc >= scheduledEndUtc)
            return 0;

        return Math.Max(0, (int)Math.Floor((scheduledEndUtc - clockOutUtc).TotalMinutes));
    }

    public async Task<AttendanceLogDto> ClockInAsync(
        Guid employeeId,
        ClockInRequest request,
        CancellationToken ct = default)
    {
        // Filter sekaligus berdasarkan employeeId untuk mencegah IDOR (karyawan A absen pakai jadwal B)
        var assignment = await context.ShiftAssignments
            .Include(a => a.Employee).ThenInclude(e => e.Branch)
            .Include(a => a.ShiftTemplate)
            .Include(a => a.AttendanceLog)
            .FirstOrDefaultAsync(a =>
                a.Id == request.ShiftAssignmentId &&
                a.EmployeeId == employeeId, ct)
            ?? throw new NotFoundException("Jadwal shift Anda tidak ditemukan.");

        if (assignment.AttendanceLog is not null)
            throw new ConflictException("Anda sudah melakukan clock-in untuk jadwal shift ini.");

        var onLeave = await context.LeaveRequests
            .AnyAsync(r =>
                r.EmployeeId == employeeId &&
                r.Status == LeaveRequestStatus.Approved &&
                r.StartDate <= assignment.WorkDate &&
                r.EndDate >= assignment.WorkDate, ct);

        if (onLeave)
            throw new ConflictException("Tidak dapat melakukan absensi pada hari cuti yang sudah disetujui.");

        var nowUtc = dateTimeProvider.UtcNow;

        if (nowUtc < assignment.ScheduledStartUtc.Subtract(EarliestClockInBeforeShift))
            throw new BusinessRuleException("Clock-in paling cepat hanya dapat dilakukan 2 jam sebelum shift dimulai.");

        if (nowUtc > assignment.ScheduledEndUtc)
            throw new BusinessRuleException("Jadwal shift ini sudah berakhir sehingga clock-in tidak lagi tersedia.");

        var (lateMinutes, status) = CalculateLateness(
            assignment.ScheduledStartUtc,
            nowUtc,
            assignment.ShiftTemplate.GracePeriodMinutes);

        var log = new AttendanceLog
        {
            EmployeeId = employeeId,
            Employee = assignment.Employee,
            ShiftAssignmentId = assignment.Id,
            ShiftAssignment = assignment,
            ClockInUtc = nowUtc,
            LateMinutes = lateMinutes,
            Status = status,
            ClockInNote = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim()
        };

        context.AttendanceLogs.Add(log);
        await context.SaveChangesAsync(ct);

        return MapLog(log);
    }

    public async Task<AttendanceLogDto> ClockOutAsync(
        Guid employeeId,
        ClockOutRequest request,
        CancellationToken ct = default)
    {
        var log = await context.AttendanceLogs
            .Include(l => l.Employee).ThenInclude(e => e.Branch)
            .Include(l => l.ShiftAssignment).ThenInclude(a => a.ShiftTemplate)
            .FirstOrDefaultAsync(l =>
                l.ShiftAssignmentId == request.ShiftAssignmentId &&
                l.EmployeeId == employeeId, ct)
            ?? throw new NotFoundException("Data clock-in untuk jadwal shift ini belum ditemukan.");

        if (log.ClockOutUtc.HasValue)
            throw new ConflictException("Anda sudah melakukan clock-out untuk jadwal shift ini.");

        var nowUtc = dateTimeProvider.UtcNow;
        if (nowUtc < log.ClockInUtc)
            throw new BusinessRuleException("Waktu clock-out tidak valid.");

        log.ClockOutUtc = nowUtc;
        log.EarlyLeaveMinutes = CalculateEarlyLeaveMinutes(log.ShiftAssignment.ScheduledEndUtc, nowUtc);

        await context.SaveChangesAsync(ct);

        return MapLog(log);
    }

    public async Task<IReadOnlyList<AttendanceLogDto>> GetMyLogsAsync(
        Guid employeeId,
        DateOnly from,
        DateOnly to,
        CancellationToken ct = default)
    {
        if (to < from)
            throw new BusinessRuleException("Tanggal akhir tidak boleh lebih kecil dari tanggal awal.");

        var logs = await context.AttendanceLogs
            .AsNoTracking()
            .Include(l => l.Employee).ThenInclude(e => e.Branch)
            .Include(l => l.ShiftAssignment).ThenInclude(a => a.ShiftTemplate)
            .Where(l =>
                l.EmployeeId == employeeId &&
                l.ShiftAssignment.WorkDate >= from &&
                l.ShiftAssignment.WorkDate <= to)
            .OrderByDescending(l => l.ShiftAssignment.ScheduledStartUtc)
            .ToListAsync(ct);

        return logs.Select(MapLog).ToList();
    }

    public async Task<IReadOnlyList<AttendanceLogDto>> GetAdminLogsAsync(
        DateOnly from,
        DateOnly to,
        Guid? branchId,
        AttendanceStatus? status,
        CancellationToken ct = default)
    {
        if (to < from)
            throw new BusinessRuleException("Tanggal akhir tidak boleh lebih kecil dari tanggal awal.");

        var query = context.AttendanceLogs
            .AsNoTracking()
            .Include(l => l.Employee).ThenInclude(e => e.Branch)
            .Include(l => l.ShiftAssignment).ThenInclude(a => a.ShiftTemplate)
            .Where(l =>
                l.ShiftAssignment.WorkDate >= from &&
                l.ShiftAssignment.WorkDate <= to);

        if (branchId.HasValue)
            query = query.Where(l => l.Employee.BranchId == branchId.Value);

        if (status.HasValue)
            query = query.Where(l => l.Status == status.Value);

        var logs = await query
            .OrderByDescending(l => l.ShiftAssignment.ScheduledStartUtc)
            .ToListAsync(ct);

        return logs.Select(MapLog).ToList();
    }

    private static AttendanceLogDto MapLog(AttendanceLog l)
    {
        var tz = l.Employee.Branch.TimeZoneId;
        return new AttendanceLogDto(
            l.Id,
            l.EmployeeId,
            l.Employee.FullName,
            l.ShiftAssignmentId,
            l.ShiftAssignment.ShiftTemplate.Name,
            l.ShiftAssignment.WorkDate,
            tz,
            TimeZoneHelper.ToLocalDateTime(l.ShiftAssignment.ScheduledStartUtc, tz),
            TimeZoneHelper.ToLocalDateTime(l.ShiftAssignment.ScheduledEndUtc, tz),
            l.ClockInUtc,
            TimeZoneHelper.ToLocalDateTime(l.ClockInUtc, tz),
            l.ClockOutUtc,
            l.ClockOutUtc.HasValue ? TimeZoneHelper.ToLocalDateTime(l.ClockOutUtc.Value, tz) : null,
            l.LateMinutes,
            l.EarlyLeaveMinutes,
            l.Status.ToString(),
            l.ClockInNote);
    }
}
