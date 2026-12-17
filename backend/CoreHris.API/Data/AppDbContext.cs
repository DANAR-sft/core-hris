using CoreHris.Api.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace CoreHris.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<Employee> Employees => Set<Employee>();
    public DbSet<ShiftTemplate> ShiftTemplates => Set<ShiftTemplate>();
    public DbSet<ShiftAssignment> ShiftAssignments => Set<ShiftAssignment>();
    public DbSet<AttendanceLog> AttendanceLogs => Set<AttendanceLog>();
    public DbSet<LeaveType> LeaveTypes => Set<LeaveType>();
    public DbSet<LeaveBalance> LeaveBalances => Set<LeaveBalance>();
    public DbSet<LeaveRequest> LeaveRequests => Set<LeaveRequest>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Branch>(entity =>
        {
            entity.ToTable("Branches");
            entity.Property(b => b.Code).HasMaxLength(16).IsRequired();
            entity.Property(b => b.Name).HasMaxLength(120).IsRequired();
            entity.Property(b => b.TimeZoneId).HasMaxLength(64).IsRequired();
            entity.HasIndex(b => b.Code).IsUnique();
        });

        modelBuilder.Entity<Employee>(entity =>
        {
            entity.ToTable("Employees");
            entity.Property(e => e.EmployeeCode).HasMaxLength(32).IsRequired();
            entity.Property(e => e.FullName).HasMaxLength(150).IsRequired();
            entity.Property(e => e.Email).HasMaxLength(150).IsRequired();
            entity.Property(e => e.PasswordHash).HasMaxLength(255).IsRequired();
            entity.Property(e => e.Position).HasMaxLength(100).IsRequired();
            entity.Property(e => e.Role).HasConversion<string>().HasMaxLength(32);

            entity.HasIndex(e => e.EmployeeCode).IsUnique();
            entity.HasIndex(e => e.Email).IsUnique();

            entity.HasOne(e => e.Branch)
                .WithMany(b => b.Employees)
                .HasForeignKey(e => e.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ShiftTemplate>(entity =>
        {
            entity.ToTable("ShiftTemplates", t =>
            {
                t.HasCheckConstraint(
                    "CK_ShiftTemplate_GracePeriod_Range",
                    "\"GracePeriodMinutes\" >= 0 AND \"GracePeriodMinutes\" <= 180");
            });

            entity.Property(s => s.Code).HasMaxLength(32).IsRequired();
            entity.Property(s => s.Name).HasMaxLength(100).IsRequired();
            entity.HasIndex(s => new { s.BranchId, s.Code }).IsUnique();

            entity.HasOne(s => s.Branch)
                .WithMany(b => b.ShiftTemplates)
                .HasForeignKey(s => s.BranchId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<ShiftAssignment>(entity =>
        {
            entity.ToTable("ShiftAssignments", t =>
            {
                t.HasCheckConstraint(
                    "CK_ShiftAssignment_UtcRange",
                    "\"ScheduledEndUtc\" > \"ScheduledStartUtc\"");
            });

            entity.Property(a => a.Notes).HasMaxLength(300);

            // Indeks non-unik agar tetap mendukung split shift dalam satu hari
            // sekaligus mempercepat query overlap lintas tengah malam
            entity.HasIndex(a => new { a.EmployeeId, a.ScheduledStartUtc, a.ScheduledEndUtc });
            entity.HasIndex(a => new { a.EmployeeId, a.WorkDate });

            entity.HasOne(a => a.Employee)
                .WithMany(e => e.ShiftAssignments)
                .HasForeignKey(a => a.EmployeeId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(a => a.ShiftTemplate)
                .WithMany(s => s.ShiftAssignments)
                .HasForeignKey(a => a.ShiftTemplateId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<AttendanceLog>(entity =>
        {
            entity.ToTable("AttendanceLogs");
            entity.Property(l => l.Status).HasConversion<string>().HasMaxLength(32);
            entity.Property(l => l.ClockInNote).HasMaxLength(300);

            // 1 jadwal shift maksimal memiliki 1 catatan absensi
            entity.HasIndex(l => l.ShiftAssignmentId).IsUnique();
            entity.HasIndex(l => new { l.EmployeeId, l.ClockInUtc });

            entity.HasOne(l => l.Employee)
                .WithMany(e => e.AttendanceLogs)
                .HasForeignKey(l => l.EmployeeId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(l => l.ShiftAssignment)
                .WithOne(a => a.AttendanceLog)
                .HasForeignKey<AttendanceLog>(l => l.ShiftAssignmentId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<LeaveType>(entity =>
        {
            entity.ToTable("LeaveTypes", t =>
            {
                t.HasCheckConstraint(
                    "CK_LeaveType_DefaultQuota_NonNegative",
                    "\"DefaultAnnualQuota\" >= 0");
            });

            entity.Property(t => t.Code).HasMaxLength(32).IsRequired();
            entity.Property(t => t.Name).HasMaxLength(100).IsRequired();
            entity.HasIndex(t => t.Code).IsUnique();
        });

        modelBuilder.Entity<LeaveBalance>(entity =>
        {
            entity.ToTable("LeaveBalances", t =>
            {
                t.HasCheckConstraint(
                    "CK_LeaveBalance_Allocated_NonNegative",
                    "\"AllocatedDays\" >= 0");
                t.HasCheckConstraint(
                    "CK_LeaveBalance_UsedDays_Valid",
                    "\"UsedDays\" >= 0 AND \"UsedDays\" <= \"AllocatedDays\"");
            });

            // PostgreSQL system column 'xmin' sebagai optimistic concurrency token
            entity.Property<uint>("xmin").IsRowVersion();

            entity.HasIndex(b => new { b.EmployeeId, b.LeaveTypeId, b.Year }).IsUnique();

            entity.HasOne(b => b.Employee)
                .WithMany(e => e.LeaveBalances)
                .HasForeignKey(b => b.EmployeeId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(b => b.LeaveType)
                .WithMany(t => t.LeaveBalances)
                .HasForeignKey(b => b.LeaveTypeId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<LeaveRequest>(entity =>
        {
            entity.ToTable("LeaveRequests", t =>
            {
                t.HasCheckConstraint(
                    "CK_LeaveRequest_DateRange",
                    "\"EndDate\" >= \"StartDate\"");
                t.HasCheckConstraint(
                    "CK_LeaveRequest_TotalDays_Positive",
                    "\"TotalDays\" > 0");
            });

            entity.Property(r => r.Reason).HasMaxLength(500).IsRequired();
            entity.Property(r => r.ReviewNote).HasMaxLength(500);
            entity.Property(r => r.Status).HasConversion<string>().HasMaxLength(32);

            entity.HasIndex(r => new { r.EmployeeId, r.Status });
            entity.HasIndex(r => new { r.StartDate, r.EndDate });

            entity.HasOne(r => r.Employee)
                .WithMany(e => e.LeaveRequests)
                .HasForeignKey(r => r.EmployeeId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasOne(r => r.LeaveType)
                .WithMany(t => t.LeaveRequests)
                .HasForeignKey(r => r.LeaveTypeId)
                .OnDelete(DeleteBehavior.Restrict);

            // Relasi opsional kedua ke Employee (Admin HR yang meninjau pengajuan)
            entity.HasOne(r => r.ReviewedByEmployee)
                .WithMany()
                .HasForeignKey(r => r.ReviewedByEmployeeId)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }

    public override int SaveChanges()
    {
        ApplyAuditTimestamps();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        ApplyAuditTimestamps();
        return base.SaveChangesAsync(cancellationToken);
    }

    private void ApplyAuditTimestamps()
    {
        var now = DateTimeOffset.UtcNow;

        foreach (var entry in ChangeTracker.Entries<BaseEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.CreatedAt = now;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.UpdatedAt = now;
            }
        }
    }
}
