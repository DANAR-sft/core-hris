import { useMemo } from "react";
import { addMonths, format, isSameMonth, parseISO, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight, Moon, Plus } from "lucide-react";
import {
  formatTimeInZone,
  getCalendarRange,
  getCalendarTitle,
  getRelativeDateKey,
  getZoneShortLabel,
  type CalendarViewMode,
} from "../lib/dateTime";
import type { ShiftAssignment } from "../types/api";

const WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

function getShiftColorClasses(code: string, isSelected: boolean): string {
  const ring = isSelected ? "ring-2 ring-indigo-600 ring-offset-1" : "";

  switch (code.toUpperCase()) {
    case "PAGI":
      return `border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100 ${ring}`;
    case "SIANG":
      return `border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 ${ring}`;
    case "MALAM":
      return `border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100 ${ring}`;
    case "SUBUH":
      return `border-teal-200 bg-teal-50 text-teal-900 hover:bg-teal-100 ${ring}`;
    default:
      return `border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100 ${ring}`;
  }
}

interface ShiftCalendarProps {
  assignments: ShiftAssignment[];
  anchorDate: string;
  viewMode: CalendarViewMode;
  todayKey: string;
  showEmployeeName?: boolean;
  selectedAssignmentId?: string | null;
  selectedDateKey?: string | null;
  onAnchorDateChange: (dateKey: string) => void;
  onViewModeChange: (mode: CalendarViewMode) => void;
  onSelectAssignment?: (assignment: ShiftAssignment) => void;
  onSelectDate?: (dateKey: string) => void;
}

export function ShiftCalendar({
  assignments,
  anchorDate,
  viewMode,
  todayKey,
  showEmployeeName = false,
  selectedAssignmentId = null,
  selectedDateKey = null,
  onAnchorDateChange,
  onViewModeChange,
  onSelectAssignment,
  onSelectDate,
}: ShiftCalendarProps) {
  const { days } = useMemo(
    () => getCalendarRange(anchorDate, viewMode),
    [anchorDate, viewMode],
  );

  const anchorMonthDate = useMemo(() => parseISO(anchorDate), [anchorDate]);

  const assignmentsByDate = useMemo(() => {
    const map = new Map<string, ShiftAssignment[]>();
    for (const item of assignments) {
      const list = map.get(item.workDate) ?? [];
      list.push(item);
      map.set(item.workDate, list);
    }
    return map;
  }, [assignments]);

  const handleNavigate = (direction: -1 | 1) => {
    if (viewMode === "week") {
      onAnchorDateChange(getRelativeDateKey(anchorDate, direction * 7));
      return;
    }
    const base = parseISO(anchorDate);
    const next = direction === 1 ? addMonths(base, 1) : subMonths(base, 1);
    onAnchorDateChange(format(next, "yyyy-MM-dd"));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
      {/* Toolbar Kalender */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleNavigate(-1)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100"
            aria-label="Periode sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onAnchorDateChange(todayKey)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => handleNavigate(1)}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100"
            aria-label="Periode berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <h2 className="ml-2 text-base font-bold capitalize text-slate-900 sm:text-lg">
            {getCalendarTitle(anchorDate, viewMode)}
          </h2>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange("week")}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
              viewMode === "week"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Mingguan
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange("month")}
            className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
              viewMode === "month"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Bulanan
          </button>
        </div>
      </div>

      {/* Grid Hari (scroll horizontal rapi di layar kecil) */}
      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
            {WEEKDAY_LABELS.map((label) => (
              <div
                key={label}
                className="px-2 py-2 text-center text-xs font-semibold tracking-wide text-slate-500 uppercase"
              >
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {days.map((day) => {
              const dateKey = format(day, "yyyy-MM-dd");
              const isCurrentMonth =
                viewMode === "week" || isSameMonth(day, anchorMonthDate);
              const isTodayCell = dateKey === todayKey;
              const isSelectedDate = selectedDateKey === dateKey;
              const dayShifts = assignmentsByDate.get(dateKey) ?? [];

              return (
                <div
                  key={dateKey}
                  className={`flex flex-col p-1.5 transition ${
                    viewMode === "week" ? "min-h-[190px]" : "min-h-[112px]"
                  } ${
                    isSelectedDate
                      ? "bg-indigo-50/40"
                      : isCurrentMonth
                        ? "bg-white"
                        : "bg-slate-50/70"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    {onSelectDate ? (
                      <button
                        type="button"
                        onClick={() => onSelectDate(dateKey)}
                        className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold transition ${
                          isTodayCell
                            ? "bg-indigo-600 text-white"
                            : isCurrentMonth
                              ? "text-slate-700 hover:bg-slate-200"
                              : "text-slate-400 hover:bg-slate-200"
                        }`}
                        title="Pilih tanggal ini untuk assign shift"
                      >
                        {format(day, "d")}
                      </button>
                    ) : (
                      <span
                        className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold ${
                          isTodayCell
                            ? "bg-indigo-600 text-white"
                            : isCurrentMonth
                              ? "text-slate-700"
                              : "text-slate-400"
                        }`}
                      >
                        {format(day, "d")}
                      </span>
                    )}

                    {onSelectDate && (
                      <button
                        type="button"
                        onClick={() => onSelectDate(dateKey)}
                        className="rounded p-0.5 text-slate-400 transition hover:bg-indigo-100 hover:text-indigo-700"
                        title={`Assign shift pada ${dateKey}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex-1 space-y-1">
                    {dayShifts.map((shift) => {
                      const isSelected = shift.id === selectedAssignmentId;
                      const startLabel = formatTimeInZone(
                        shift.scheduledStartUtc,
                        shift.timeZoneId,
                      );
                      const endLabel = formatTimeInZone(
                        shift.scheduledEndUtc,
                        shift.timeZoneId,
                      );
                      const zoneShort = getZoneShortLabel(shift.timeZoneId);

                      return (
                        <button
                          key={shift.id}
                          type="button"
                          onClick={() => onSelectAssignment?.(shift)}
                          className={`w-full rounded-md border px-1.5 py-1 text-left text-[11px] leading-tight transition ${getShiftColorClasses(shift.shiftCode, isSelected)}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-semibold">
                              {showEmployeeName
                                ? shift.employeeName
                                : shift.shiftName}
                            </span>
                            {shift.attendanceStatus === "OnTime" && (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                                title="Tepat waktu"
                              />
                            )}
                            {shift.attendanceStatus === "Late" && (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full bg-red-500"
                                title="Terlambat"
                              />
                            )}
                          </div>

                          <div className="mt-0.5 flex items-center gap-1 opacity-85">
                            <span>
                              {startLabel}–{endLabel}
                            </span>
                            {shift.isOvernight && (
                              <span
                                className="inline-flex items-center gap-0.5 font-semibold"
                                title="Lintas tengah malam"
                              >
                                <Moon className="h-2.5 w-2.5" />
                                +1
                              </span>
                            )}
                          </div>

                          {(showEmployeeName || viewMode === "week") && (
                            <p className="mt-0.5 truncate text-[10px] opacity-75">
                              {shift.shiftCode} · {zoneShort}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legenda */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-[11px] text-slate-600">
        <span className="font-semibold text-slate-500">Kode:</span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded border border-sky-300 bg-sky-100" />{" "}
          Pagi
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded border border-amber-300 bg-amber-100" />{" "}
          Siang
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded border border-indigo-300 bg-indigo-100" />{" "}
          Malam (+1)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded border border-teal-300 bg-teal-100" />{" "}
          Subuh
        </span>
        <span className="ml-auto flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Tepat Waktu
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-500" /> Terlambat
          </span>
        </span>
      </div>
    </div>
  );
}
