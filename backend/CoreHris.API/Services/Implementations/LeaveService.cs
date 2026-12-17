using CoreHris.Api.Common;
using CoreHris.Api.Data;
using CoreHris.Api.Domain.Entities;
using CoreHris.Api.Domain.Enums;
using CoreHris.Api.DTOs.Ess;
using CoreHris.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CoreHris.Api.Services.Implementations;

public class LeaveService(
    AppDbContext context,
    IDateTimeProvider dateTimeProvider) : ILeaveService
{
    // Untuk operasional berbasis shift (Sabtu/Minggu bisa menjadi hari kerja aktif),
    // MVP menghitung total hari kalender inklusif. Mudah diperluas dengan tabel hari libur nasional.
    public static int CalculateTotalDays(DateOnly startDate, DateOnly endDate)
    {
        if (endDate < startDate)
            throw new BusinessRuleException("Tanggal selesai tidak boleh lebih awal dari tanggal mulai.");

        return endDate.DayNumber - startDate.DayNumber + 1;
    }

    public async Task<IReadOnlyList<LeaveTypeDto>> GetLeaveTypesAsync(CancellationToken ct = default)
    {
        return await context.LeaveTypes
            .AsNoTracking()
            .Where(t => t.IsActive)
            .OrderBy(t => t.Name)
            .Select(t => new LeaveTypeDto(t.Id, t.Code, t.Name, t.RequiresQuota, t.DefaultAnnualQuota))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<LeaveBalanceDto>> GetMyBalancesAsync(
        Guid employeeId,
        int year,
        CancellationToken ct = default)
    {
        var balances = await context.LeaveBalances
            .AsNoTracking()
            .Include(b => b.LeaveType)
            .Where(b => b.EmployeeId == employeeId && b.Year == year)
            .ToListAsync(ct);

        var pendingByType = await context.LeaveRequests
            .AsNoTracking()
            .Where(r =>
                r.EmployeeId == employeeId &&
                r.Status == LeaveRequestStatus.Pending &&
                r.StartDate.Year == year)
            .GroupBy(r => r.LeaveTypeId)
            .Select(g => new { LeaveTypeId = g.Key, TotalDays = g.Sum(x => x.TotalDays) })
            .ToDictionaryAsync(x => x.LeaveTypeId, x => x.TotalDays, ct);

        return balances.Select(b =>
        {
            var pendingDays = pendingByType.GetValueOrDefault(b.LeaveTypeId, 0);
            var availableDays = Math.Max(0, b.RemainingDays - pendingDays);

            return new LeaveBalanceDto(
                b.Id,
                b.LeaveTypeId,
                b.LeaveType.Code,
                b.LeaveType.Name,
                b.Year,
                b.AllocatedDays,
                b.UsedDays,
                b.RemainingDays,
                pendingDays,
                availableDays);
        }).ToList();
    }

    public async Task<IReadOnlyList<LeaveRequestDto>> GetMyRequestsAsync(
        Guid employeeId,
        LeaveRequestStatus? status,
        CancellationToken ct = default)
    {
        var query = context.LeaveRequests
            .AsNoTracking()
            .Include(r => r.Employee).ThenInclude(e => e.Branch)
            .Include(r => r.LeaveType)
            .Include(r => r.ReviewedByEmployee)
            .Where(r => r.EmployeeId == employeeId);

        if (status.HasValue)
            query = query.Where(r => r.Status == status.Value);

        var requests = await query
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(ct);

        return requests.Select(MapRequest).ToList();
    }

    public async Task<IReadOnlyList<LeaveRequestDto>> GetAllRequestsAsync(
        LeaveRequestStatus? status,
        Guid? branchId,
        CancellationToken ct = default)
    {
        var query = context.LeaveRequests
            .AsNoTracking()
            .Include(r => r.Employee).ThenInclude(e => e.Branch)
            .Include(r => r.LeaveType)
            .Include(r => r.ReviewedByEmployee)
            .AsQueryable();

        if (status.HasValue)
            query = query.Where(r => r.Status == status.Value);

        if (branchId.HasValue)
            query = query.Where(r => r.Employee.BranchId == branchId.Value);

        var requests = await query
            .OrderBy(r => r.Status == LeaveRequestStatus.Pending ? 0 : 1)
            .ThenByDescending(r => r.CreatedAt)
            .ToListAsync(ct);

        return requests.Select(MapRequest).ToList();
    }

    public async Task<LeaveRequestDto> SubmitRequestAsync(
        Guid employeeId,
        CreateLeaveRequest request,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(request.Reason))
            throw new BusinessRuleException("Alasan pengajuan cuti/izin wajib diisi.");

        if (request.StartDate.Year != request.EndDate.Year)
            throw new BusinessRuleException(
                "Pengajuan cuti lintas tahun harus dipisah per tahun kalender agar perhitungan kuota tahunan tetap akurat.");

        var totalDays = CalculateTotalDays(request.StartDate, request.EndDate);

        var employee = await context.Employees
            .Include(e => e.Branch)
            .FirstOrDefaultAsync(e => e.Id == employeeId && e.IsActive, ct)
            ?? throw new NotFoundException("Karyawan tidak ditemukan.");

        var leaveType = await context.LeaveTypes
            .FirstOrDefaultAsync(t => t.Id == request.LeaveTypeId && t.IsActive, ct)
            ?? throw new NotFoundException("Jenis cuti tidak ditemukan.");

        // Cegah pengajuan bentrok dengan pengajuan Pending/Approved lain milik karyawan yang sama
        var hasOverlap = await context.LeaveRequests.AnyAsync(r =>
            r.EmployeeId == employeeId &&
            (r.Status == LeaveRequestStatus.Pending || r.Status == LeaveRequestStatus.Approved) &&
            r.StartDate <= request.EndDate &&
            r.EndDate >= request.StartDate, ct);

        if (hasOverlap)
            throw new ConflictException("Tanggal pengajuan bentrok dengan pengajuan cuti lain yang masih menunggu atau sudah disetujui.");

        if (leaveType.RequiresQuota)
        {
            var year = request.StartDate.Year;
            var balance = await context.LeaveBalances
                .AsNoTracking()
                .FirstOrDefaultAsync(b =>
                    b.EmployeeId == employeeId &&
                    b.LeaveTypeId == leaveType.Id &&
                    b.Year == year, ct)
                ?? throw new BusinessRuleException($"Kuota '{leaveType.Name}' untuk tahun {year} belum tersedia. Hubungi Admin HR.");

            // Pertahanan berlapis: hitung juga cuti Pending agar karyawan tidak bisa "double-booking" kuota
            var pendingDays = await context.LeaveRequests
                .Where(r =>
                    r.EmployeeId == employeeId &&
                    r.LeaveTypeId == leaveType.Id &&
                    r.Status == LeaveRequestStatus.Pending &&
                    r.StartDate.Year == year)
                .SumAsync(r => r.TotalDays, ct);

            var availableDays = balance.RemainingDays - pendingDays;
            if (totalDays > availableDays)
                throw new BusinessRuleException(
                    $"Kuota cuti tidak mencukupi. Sisa tersedia (setelah dikurangi pengajuan pending): {Math.Max(0, availableDays)} hari, diminta: {totalDays} hari.");
        }

        var leaveRequest = new LeaveRequest
        {
            EmployeeId = employeeId,
            Employee = employee,
            LeaveTypeId = leaveType.Id,
            LeaveType = leaveType,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            TotalDays = totalDays,
            Reason = request.Reason.Trim(),
            Status = LeaveRequestStatus.Pending
        };

        context.LeaveRequests.Add(leaveRequest);
        await context.SaveChangesAsync(ct);

        return MapRequest(leaveRequest);
    }

    public async Task<LeaveRequestDto> CancelRequestAsync(
        Guid employeeId,
        Guid requestId,
        CancellationToken ct = default)
    {
        var leaveRequest = await context.LeaveRequests
            .Include(r => r.Employee).ThenInclude(e => e.Branch)
            .Include(r => r.LeaveType)
            .Include(r => r.ReviewedByEmployee)
            .FirstOrDefaultAsync(r => r.Id == requestId && r.EmployeeId == employeeId, ct)
            ?? throw new NotFoundException("Pengajuan cuti tidak ditemukan.");

        try
        {
            leaveRequest.Cancel();
        }
        catch (InvalidOperationException ex)
        {
            throw new BusinessRuleException(ex.Message);
        }

        await context.SaveChangesAsync(ct);

        return MapRequest(leaveRequest);
    }

    public async Task<LeaveRequestDto> ReviewRequestAsync(
        Guid reviewerId,
        Guid requestId,
        ReviewLeaveRequest request,
        CancellationToken ct = default)
    {
        // Wajib memakai ExecutionStrategy karena EnableRetryOnFailure aktif untuk koneksi serverless Neon
        var strategy = context.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            context.ChangeTracker.Clear();
            await using var transaction = await context.Database.BeginTransactionAsync(ct);

            var leaveRequest = await context.LeaveRequests
                .Include(r => r.Employee).ThenInclude(e => e.Branch)
                .Include(r => r.LeaveType)
                .FirstOrDefaultAsync(r => r.Id == requestId, ct)
                ?? throw new NotFoundException("Pengajuan cuti tidak ditemukan.");

            var reviewerName = await context.Employees
                .Where(e => e.Id == reviewerId)
                .Select(e => e.FullName)
                .FirstOrDefaultAsync(ct)
                ?? throw new NotFoundException("Akun peninjau tidak ditemukan.");

            var reviewedAtUtc = dateTimeProvider.UtcNow;
            var note = string.IsNullOrWhiteSpace(request.ReviewNote) ? null : request.ReviewNote.Trim();

            try
            {
                if (request.Approve)
                {
                    // Pastikan tidak ada jadwal shift aktif yang bertabrakan pada rentang tanggal cuti
                    var hasShiftConflict = await context.ShiftAssignments.AnyAsync(a =>
                        a.EmployeeId == leaveRequest.EmployeeId &&
                        a.WorkDate >= leaveRequest.StartDate &&
                        a.WorkDate <= leaveRequest.EndDate, ct);

                    if (hasShiftConflict)
                        throw new ConflictException(
                            "Karyawan masih memiliki jadwal shift pada rentang tanggal cuti ini. Hapus jadwal shift tersebut terlebih dahulu.");

                    if (leaveRequest.LeaveType.RequiresQuota)
                    {
                        var year = leaveRequest.StartDate.Year;
                        var balance = await context.LeaveBalances
                            .FirstOrDefaultAsync(b =>
                                b.EmployeeId == leaveRequest.EmployeeId &&
                                b.LeaveTypeId == leaveRequest.LeaveTypeId &&
                                b.Year == year, ct)
                            ?? throw new BusinessRuleException($"Kuota cuti tahun {year} karyawan tidak ditemukan.");

                        // Method OOP Deduct memvalidasi kuota sebelum menambah UsedDays
                        balance.Deduct(leaveRequest.TotalDays);
                    }

                    leaveRequest.Approve(reviewerId, reviewedAtUtc, note);
                }
                else
                {
                    leaveRequest.Reject(reviewerId, reviewedAtUtc, note);
                }

                await context.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException ex)
            {
                await transaction.RollbackAsync(ct);
                throw new BusinessRuleException(ex.Message);
            }
            catch (DbUpdateConcurrencyException)
            {
                await transaction.RollbackAsync(ct);
                throw new ConflictException(
                    "Kuota cuti atau status pengajuan sedang diubah oleh admin lain. Muat ulang data dan coba lagi.");
            }

            return new LeaveRequestDto(
                leaveRequest.Id,
                leaveRequest.EmployeeId,
                leaveRequest.Employee.EmployeeCode,
                leaveRequest.Employee.FullName,
                leaveRequest.Employee.Branch.Name,
                leaveRequest.LeaveTypeId,
                leaveRequest.LeaveType.Code,
                leaveRequest.LeaveType.Name,
                leaveRequest.StartDate,
                leaveRequest.EndDate,
                leaveRequest.TotalDays,
                leaveRequest.Reason,
                leaveRequest.Status.ToString(),
                leaveRequest.CreatedAt,
                reviewerName,
                leaveRequest.ReviewedAtUtc,
                leaveRequest.ReviewNote);
        });
    }

    private static LeaveRequestDto MapRequest(LeaveRequest r) => new(
        r.Id,
        r.EmployeeId,
        r.Employee.EmployeeCode,
        r.Employee.FullName,
        r.Employee.Branch.Name,
        r.LeaveTypeId,
        r.LeaveType.Code,
        r.LeaveType.Name,
        r.StartDate,
        r.EndDate,
        r.TotalDays,
        r.Reason,
        r.Status.ToString(),
        r.CreatedAt,
        r.ReviewedByEmployee?.FullName,
        r.ReviewedAtUtc,
        r.ReviewNote);
}
