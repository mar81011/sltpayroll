import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getDay,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";

/** Week boundaries: Monday → Sunday (roster, dashboard weekly view). */
export const WEEK_STARTS_ON = 1;

const ABSENT_NOTE = "Absent";

export function isRosterAbsentEntry(entry) {
  if (!entry) return false;
  const note = typeof entry.note === "string" ? entry.note.trim().toLowerCase() : "";
  return note === ABSENT_NOTE.toLowerCase() && Number(entry.gross_pay ?? 0) === 0;
}

export function isSunday(dayDate) {
  return getDay(dayDate) === 0;
}

/**
 * Roster cell state: Sunday with no row shows "—"; Mon–Sat with no row are implicit present (payroll assumes daily rate).
 */
export function rosterCellKind(entry, dayDate) {
  if (!entry) {
    if (isSunday(dayDate)) return "sundayOff";
    return "implicitPresent";
  }
  if (isRosterAbsentEntry(entry)) return "absent";
  return "presentSaved";
}

/** Next upsert status for roster tap: present | absent | none (delete row, Sundays only). */
export function nextRosterUpsertStatus(kind, dayDate) {
  const sun = isSunday(dayDate);
  if (sun) {
    if (kind === "sundayOff") return "present";
    if (kind === "presentSaved") return "absent";
    if (kind === "absent") return "none";
  }
  if (kind === "implicitPresent") return "absent";
  if (kind === "absent") return "present";
  if (kind === "presentSaved") return "absent";
  return "present";
}

export function rosterNextTapHint(kind, dayDate) {
  const next = nextRosterUpsertStatus(kind, dayDate);
  if (next === "present") return "Present";
  if (next === "absent") return "Absent";
  return "— (clear day)";
}

export function getViewRange(viewMode, referenceDate) {
  if (viewMode === "weekly") {
    const start = startOfWeek(referenceDate, { weekStartsOn: WEEK_STARTS_ON });
    const end = endOfWeek(referenceDate, { weekStartsOn: WEEK_STARTS_ON });
    return {
      start,
      end,
      label: `${format(start, "MMM d")} - ${format(end, "MMM d, yyyy")}`,
    };
  }

  const start = startOfMonth(referenceDate);
  const end = endOfMonth(referenceDate);
  return {
    start,
    end,
    label: format(referenceDate, "MMMM yyyy"),
  };
}

export function toISODate(date) {
  return format(date, "yyyy-MM-dd");
}

function buildImplicitWorkdayEntries(employees, rangeStartStr, rangeEndStr, existingEntries) {
  const keys = new Set(existingEntries.map((e) => `${e.employee_id}|${e.entry_date}`));
  const start = parseISO(`${rangeStartStr}T12:00:00`);
  const end = parseISO(`${rangeEndStr}T12:00:00`);
  const days = eachDayOfInterval({ start, end });
  const synthetic = [];

  for (const emp of employees) {
    const rate = Number(emp.daily_rate ?? 0);
    const name = emp.full_name ?? "Unknown Employee";
    const id = emp.id;
    for (const d of days) {
      if (isSunday(d)) continue;
      const ds = toISODate(d);
      const key = `${id}|${ds}`;
      if (keys.has(key)) continue;
      synthetic.push({
        employee_id: id,
        entry_date: ds,
        gross_pay: rate,
        manual_adjustment: 0,
        employee_deductions: [],
        employees: { full_name: name },
      });
      keys.add(key);
    }
  }
  return synthetic;
}

/**
 * @param {object} [options]
 * @param {boolean} [options.implicitWorkdayPresent] — add Mon–Sat days with no DB row at each employee's daily_rate
 * @param {Array} [options.employees] — from getEmployees(); required if implicitWorkdayPresent
 * @param {string} [options.rangeStart] — yyyy-MM-dd
 * @param {string} [options.rangeEnd] — yyyy-MM-dd
 * @param {Array} [options.weeklyDeductionRows] — from getWeeklyDeductionsForRange; each has employee_id, amount, employees.full_name, deduction_types.name
 */
export function summarizeEntries(entries, options = {}) {
  const {
    implicitWorkdayPresent = false,
    employees,
    rangeStart,
    rangeEnd,
    weeklyDeductionRows = [],
  } = options;

  let list = entries;
  if (implicitWorkdayPresent && employees?.length && rangeStart && rangeEnd) {
    list = [...entries, ...buildImplicitWorkdayEntries(employees, rangeStart, rangeEnd, entries)];
  }

  const perEmployee = new Map();
  let totalGrossPay = 0;
  let totalAdjustments = 0;
  let totalDeductions = 0;

  for (const entry of list) {
    if (!perEmployee.has(entry.employee_id)) {
      perEmployee.set(entry.employee_id, {
        employeeId: entry.employee_id,
        employeeName: entry.employees?.full_name ?? "Unknown Employee",
        grossPay: 0,
        adjustments: 0,
        deductions: 0,
        net: 0,
      });
    }
    const bucket = perEmployee.get(entry.employee_id);

    const grossPay = Number(entry.gross_pay ?? 0);
    bucket.grossPay += grossPay;
    totalGrossPay += grossPay;

    const adjustment = Number(entry.manual_adjustment ?? 0);
    bucket.adjustments += adjustment;
    totalAdjustments += adjustment;

    const entryDeductions = (entry.employee_deductions ?? []).reduce(
      (sum, deduction) => sum + Number(deduction.amount ?? 0),
      0,
    );
    bucket.deductions += entryDeductions;
    totalDeductions += entryDeductions;
  }

  for (const wd of weeklyDeductionRows) {
    const eid = wd.employee_id;
    const amt = Number(wd.amount ?? 0);
    if (!eid || !amt) continue;
    if (!perEmployee.has(eid)) {
      perEmployee.set(eid, {
        employeeId: eid,
        employeeName: wd.employees?.full_name ?? "Unknown Employee",
        grossPay: 0,
        adjustments: 0,
        deductions: 0,
        net: 0,
      });
    }
    const bucket = perEmployee.get(eid);
    bucket.deductions += amt;
    totalDeductions += amt;
  }

  for (const data of perEmployee.values()) {
    data.net = data.grossPay + data.adjustments - data.deductions;
  }

  return {
    totalGrossPay,
    totalAdjustments,
    totalDeductions,
    totalNet: totalGrossPay + totalAdjustments - totalDeductions,
    employeeRows: [...perEmployee.values()].sort((a, b) =>
      a.employeeName.localeCompare(b.employeeName),
    ),
  };
}
