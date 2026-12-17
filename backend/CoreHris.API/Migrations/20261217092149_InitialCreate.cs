using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CoreHris.API.Migrations;

/// <inheritdoc />
public partial class _20261217092149_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Branches",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Code = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                TimeZoneId = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Branches", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "LeaveTypes",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                RequiresQuota = table.Column<bool>(type: "boolean", nullable: false),
                DefaultAnnualQuota = table.Column<int>(type: "integer", nullable: false),
                IsActive = table.Column<bool>(type: "boolean", nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_LeaveTypes", x => x.Id);
                table.CheckConstraint("CK_LeaveType_DefaultQuota_NonNegative", "\"DefaultAnnualQuota\" >= 0");
            });

        migrationBuilder.CreateTable(
            name: "Employees",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                EmployeeCode = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                FullName = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                Email = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                PasswordHash = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                Position = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Role = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                IsActive = table.Column<bool>(type: "boolean", nullable: false),
                HireDate = table.Column<DateOnly>(type: "date", nullable: false),
                BranchId = table.Column<Guid>(type: "uuid", nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Employees", x => x.Id);
                table.ForeignKey(
                    name: "FK_Employees_Branches_BranchId",
                    column: x => x.BranchId,
                    principalTable: "Branches",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "ShiftTemplates",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                BranchId = table.Column<Guid>(type: "uuid", nullable: false),
                Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                StartTime = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                EndTime = table.Column<TimeOnly>(type: "time without time zone", nullable: false),
                GracePeriodMinutes = table.Column<int>(type: "integer", nullable: false),
                IsActive = table.Column<bool>(type: "boolean", nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ShiftTemplates", x => x.Id);
                table.CheckConstraint("CK_ShiftTemplate_GracePeriod_Range", "\"GracePeriodMinutes\" >= 0 AND \"GracePeriodMinutes\" <= 180");
                table.ForeignKey(
                    name: "FK_ShiftTemplates_Branches_BranchId",
                    column: x => x.BranchId,
                    principalTable: "Branches",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "LeaveBalances",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                LeaveTypeId = table.Column<Guid>(type: "uuid", nullable: false),
                Year = table.Column<int>(type: "integer", nullable: false),
                AllocatedDays = table.Column<int>(type: "integer", nullable: false),
                UsedDays = table.Column<int>(type: "integer", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_LeaveBalances", x => x.Id);
                table.CheckConstraint("CK_LeaveBalance_Allocated_NonNegative", "\"AllocatedDays\" >= 0");
                table.CheckConstraint("CK_LeaveBalance_UsedDays_Valid", "\"UsedDays\" >= 0 AND \"UsedDays\" <= \"AllocatedDays\"");
                table.ForeignKey(
                    name: "FK_LeaveBalances_Employees_EmployeeId",
                    column: x => x.EmployeeId,
                    principalTable: "Employees",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_LeaveBalances_LeaveTypes_LeaveTypeId",
                    column: x => x.LeaveTypeId,
                    principalTable: "LeaveTypes",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "LeaveRequests",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                LeaveTypeId = table.Column<Guid>(type: "uuid", nullable: false),
                StartDate = table.Column<DateOnly>(type: "date", nullable: false),
                EndDate = table.Column<DateOnly>(type: "date", nullable: false),
                TotalDays = table.Column<int>(type: "integer", nullable: false),
                Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                ReviewedByEmployeeId = table.Column<Guid>(type: "uuid", nullable: true),
                ReviewedAtUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                ReviewNote = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_LeaveRequests", x => x.Id);
                table.CheckConstraint("CK_LeaveRequest_DateRange", "\"EndDate\" >= \"StartDate\"");
                table.CheckConstraint("CK_LeaveRequest_TotalDays_Positive", "\"TotalDays\" > 0");
                table.ForeignKey(
                    name: "FK_LeaveRequests_Employees_EmployeeId",
                    column: x => x.EmployeeId,
                    principalTable: "Employees",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_LeaveRequests_Employees_ReviewedByEmployeeId",
                    column: x => x.ReviewedByEmployeeId,
                    principalTable: "Employees",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_LeaveRequests_LeaveTypes_LeaveTypeId",
                    column: x => x.LeaveTypeId,
                    principalTable: "LeaveTypes",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "ShiftAssignments",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                ShiftTemplateId = table.Column<Guid>(type: "uuid", nullable: false),
                WorkDate = table.Column<DateOnly>(type: "date", nullable: false),
                ScheduledStartUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                ScheduledEndUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                Notes = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ShiftAssignments", x => x.Id);
                table.CheckConstraint("CK_ShiftAssignment_UtcRange", "\"ScheduledEndUtc\" > \"ScheduledStartUtc\"");
                table.ForeignKey(
                    name: "FK_ShiftAssignments_Employees_EmployeeId",
                    column: x => x.EmployeeId,
                    principalTable: "Employees",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_ShiftAssignments_ShiftTemplates_ShiftTemplateId",
                    column: x => x.ShiftTemplateId,
                    principalTable: "ShiftTemplates",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "AttendanceLogs",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                EmployeeId = table.Column<Guid>(type: "uuid", nullable: false),
                ShiftAssignmentId = table.Column<Guid>(type: "uuid", nullable: false),
                ClockInUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                ClockOutUtc = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                LateMinutes = table.Column<int>(type: "integer", nullable: false),
                EarlyLeaveMinutes = table.Column<int>(type: "integer", nullable: false),
                Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                ClockInNote = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AttendanceLogs", x => x.Id);
                table.ForeignKey(
                    name: "FK_AttendanceLogs_Employees_EmployeeId",
                    column: x => x.EmployeeId,
                    principalTable: "Employees",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_AttendanceLogs_ShiftAssignments_ShiftAssignmentId",
                    column: x => x.ShiftAssignmentId,
                    principalTable: "ShiftAssignments",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_AttendanceLogs_EmployeeId_ClockInUtc",
            table: "AttendanceLogs",
            columns: new[] { "EmployeeId", "ClockInUtc" });

        migrationBuilder.CreateIndex(
            name: "IX_AttendanceLogs_ShiftAssignmentId",
            table: "AttendanceLogs",
            column: "ShiftAssignmentId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_Branches_Code",
            table: "Branches",
            column: "Code",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_Employees_BranchId",
            table: "Employees",
            column: "BranchId");

        migrationBuilder.CreateIndex(
            name: "IX_Employees_Email",
            table: "Employees",
            column: "Email",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_Employees_EmployeeCode",
            table: "Employees",
            column: "EmployeeCode",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_LeaveBalances_EmployeeId_LeaveTypeId_Year",
            table: "LeaveBalances",
            columns: new[] { "EmployeeId", "LeaveTypeId", "Year" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_LeaveBalances_LeaveTypeId",
            table: "LeaveBalances",
            column: "LeaveTypeId");

        migrationBuilder.CreateIndex(
            name: "IX_LeaveRequests_EmployeeId_Status",
            table: "LeaveRequests",
            columns: new[] { "EmployeeId", "Status" });

        migrationBuilder.CreateIndex(
            name: "IX_LeaveRequests_LeaveTypeId",
            table: "LeaveRequests",
            column: "LeaveTypeId");

        migrationBuilder.CreateIndex(
            name: "IX_LeaveRequests_ReviewedByEmployeeId",
            table: "LeaveRequests",
            column: "ReviewedByEmployeeId");

        migrationBuilder.CreateIndex(
            name: "IX_LeaveRequests_StartDate_EndDate",
            table: "LeaveRequests",
            columns: new[] { "StartDate", "EndDate" });

        migrationBuilder.CreateIndex(
            name: "IX_LeaveTypes_Code",
            table: "LeaveTypes",
            column: "Code",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_ShiftAssignments_EmployeeId_ScheduledStartUtc_ScheduledEndU~",
            table: "ShiftAssignments",
            columns: new[] { "EmployeeId", "ScheduledStartUtc", "ScheduledEndUtc" });

        migrationBuilder.CreateIndex(
            name: "IX_ShiftAssignments_EmployeeId_WorkDate",
            table: "ShiftAssignments",
            columns: new[] { "EmployeeId", "WorkDate" });

        migrationBuilder.CreateIndex(
            name: "IX_ShiftAssignments_ShiftTemplateId",
            table: "ShiftAssignments",
            column: "ShiftTemplateId");

        migrationBuilder.CreateIndex(
            name: "IX_ShiftTemplates_BranchId_Code",
            table: "ShiftTemplates",
            columns: new[] { "BranchId", "Code" },
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "AttendanceLogs");

        migrationBuilder.DropTable(
            name: "LeaveBalances");

        migrationBuilder.DropTable(
            name: "LeaveRequests");

        migrationBuilder.DropTable(
            name: "ShiftAssignments");

        migrationBuilder.DropTable(
            name: "LeaveTypes");

        migrationBuilder.DropTable(
            name: "Employees");

        migrationBuilder.DropTable(
            name: "ShiftTemplates");

        migrationBuilder.DropTable(
            name: "Branches");
    }
}
