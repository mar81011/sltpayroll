import { endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";

export function getViewRange(viewMode, referenceDate) {
  if (viewMode === "weekly") {
    const start = startOfWeek(referenceDate, { weekStartsOn: 1 });
    const end = endOfWeek(referenceDate, { weekStartsOn: 1 });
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

export function summarizeEntries(entries) {
  const perEmployee = new Map();
  let totalGrossPay = 0;
  let totalAdjustments = 0;
  let totalDeductions = 0;

  for (const entry of entries) {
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
