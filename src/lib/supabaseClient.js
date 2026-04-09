import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Keep app booting so UI can still load while env vars are being configured.
  console.warn("Supabase env vars are missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
}

export const supabase = createClient(
  supabaseUrl ?? "https://placeholder.supabase.co",
  supabaseAnonKey ?? "placeholder-key",
);

function resolveDailyRate(employeeRow) {
  if (employeeRow.daily_rate !== null && employeeRow.daily_rate !== undefined) {
    return Number(employeeRow.daily_rate ?? 0);
  }

  const baseSalary = Number(employeeRow.base_salary ?? 0);
  const period = employeeRow.salary_period;
  if (period === "weekly") return baseSalary / 7;
  if (period === "monthly") return baseSalary / 30.4375;
  return baseSalary;
}

export async function getEmployees() {
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((employee) => ({
    ...employee,
    daily_rate: resolveDailyRate(employee),
  }));
}

export async function upsertEmployee(employee) {
  const dailyRate = Number(employee.daily_rate ?? 0);
  const payload = {
    id: employee.id,
    full_name: employee.full_name,
    daily_rate: dailyRate,
  };
  if (Object.prototype.hasOwnProperty.call(employee, "role")) {
    payload.role = employee.role;
  }
  const firstAttempt = await supabase.from("employees").upsert(payload);
  if (!firstAttempt.error) return;

  const isLegacySalaryPeriodConstraint =
    firstAttempt.error.code === "23502" &&
    firstAttempt.error.message?.includes("salary_period");
  if (!isLegacySalaryPeriodConstraint) {
    throw firstAttempt.error;
  }

  // Compatibility path for older schemas that still require salary_period/base_salary.
  const legacyPayload = {
    ...payload,
    base_salary: dailyRate * 7,
    salary_period: "weekly",
  };
  const fallbackAttempt = await supabase.from("employees").upsert(legacyPayload);
  if (fallbackAttempt.error) throw fallbackAttempt.error;
}

export async function deleteEmployee(employeeId) {
  const { error } = await supabase.from("employees").delete().eq("id", employeeId);
  if (error) throw error;
}

export async function getDeductionTypes() {
  const { data, error } = await supabase
    .from("deduction_types")
    .select("*")
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function ensureDeductionType(name) {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Deduction name is required.");
  }
  const { data, error } = await supabase
    .from("deduction_types")
    .upsert({ name: trimmed }, { onConflict: "name" })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function getPayrollEntriesByRange(startDate, endDate) {
  const { data, error } = await supabase
    .from("payroll_entries")
    .select(
      "*, employees(id, full_name, role, daily_rate), employee_deductions(*, deduction_types(name))",
    )
    .gte("entry_date", startDate)
    .lte("entry_date", endDate)
    .order("entry_date", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getPayrollEntriesByDate(dateString) {
  return getPayrollEntriesByRange(dateString, dateString);
}

function normalizeDeductions(deductions, entryId) {
  return (deductions ?? [])
    .filter((item) => item.deduction_type_id && Number(item.amount) > 0)
    .map((item) => ({
      payroll_entry_id: entryId,
      deduction_type_id: item.deduction_type_id,
      amount: Number(item.amount),
    }));
}

export async function createPayrollEntry({
  employee_id,
  entry_date,
  gross_pay,
  note,
  manual_adjustment,
  deductions,
}) {
  const { data: existingEntry, error: duplicateCheckError } = await supabase
    .from("payroll_entries")
    .select("id")
    .eq("employee_id", employee_id)
    .eq("entry_date", entry_date)
    .maybeSingle();
  if (duplicateCheckError) throw duplicateCheckError;
  if (existingEntry) {
    throw new Error("This employee already has a payroll entry for the selected date.");
  }

  const { data: entry, error: entryError } = await supabase
    .from("payroll_entries")
    .insert({
      employee_id,
      entry_date,
      gross_pay: Number(gross_pay ?? 0),
      note,
      manual_adjustment: Number(manual_adjustment ?? 0),
    })
    .select("*")
    .single();

  if (entryError) {
    if (entryError.message?.includes("gross_pay")) {
      throw new Error(
        "Database is missing payroll_entries.gross_pay. Re-run supabase/schema.sql in Supabase SQL Editor.",
      );
    }
    throw entryError;
  }

  const normalizedDeductions = normalizeDeductions(deductions, entry.id);

  if (normalizedDeductions.length) {
    const { error: deductionsError } = await supabase
      .from("employee_deductions")
      .insert(normalizedDeductions);
    if (deductionsError) throw deductionsError;
  }
}

export async function updatePayrollEntry({
  id,
  employee_id,
  entry_date,
  gross_pay,
  note,
  manual_adjustment,
  deductions,
}) {
  const { data: existingEntry, error: duplicateCheckError } = await supabase
    .from("payroll_entries")
    .select("id")
    .eq("employee_id", employee_id)
    .eq("entry_date", entry_date)
    .neq("id", id)
    .maybeSingle();
  if (duplicateCheckError) throw duplicateCheckError;
  if (existingEntry) {
    throw new Error("This employee already has a payroll entry for the selected date.");
  }

  const { error: updateError } = await supabase
    .from("payroll_entries")
    .update({
      employee_id,
      entry_date,
      gross_pay: Number(gross_pay ?? 0),
      note,
      manual_adjustment: Number(manual_adjustment ?? 0),
    })
    .eq("id", id);
  if (updateError) throw updateError;

  const { error: deleteError } = await supabase
    .from("employee_deductions")
    .delete()
    .eq("payroll_entry_id", id);
  if (deleteError) throw deleteError;

  const normalizedDeductions = normalizeDeductions(deductions, id);
  if (!normalizedDeductions.length) return;

  const { error: insertError } = await supabase
    .from("employee_deductions")
    .insert(normalizedDeductions);
  if (insertError) throw insertError;
}

export async function deletePayrollEntry(entryId) {
  const { error } = await supabase.from("payroll_entries").delete().eq("id", entryId);
  if (error) throw error;
}

/** Weekly deductions: week_start_date is the Monday (matches WEEK_STARTS_ON). */
export async function getWeeklyDeductionsForRange(startDate, endDate) {
  const { data, error } = await supabase
    .from("employee_week_deductions")
    .select("*, employees(full_name), deduction_types(name)")
    .gte("week_start_date", startDate)
    .lte("week_start_date", endDate)
    .order("week_start_date", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function upsertWeeklyDeduction({
  id,
  employee_id,
  week_start_date,
  deduction_type_id,
  amount,
}) {
  const payload = {
    employee_id,
    week_start_date,
    deduction_type_id,
    amount: Number(amount ?? 0),
  };
  if (id) {
    const { error } = await supabase.from("employee_week_deductions").update(payload).eq("id", id);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from("employee_week_deductions").upsert(payload, {
    onConflict: "employee_id,week_start_date,deduction_type_id",
  });
  if (error) throw error;
}

export async function deleteWeeklyDeduction(rowId) {
  const { error } = await supabase.from("employee_week_deductions").delete().eq("id", rowId);
  if (error) throw error;
}

export async function getIncentiveTypes() {
  const { data, error } = await supabase
    .from("incentive_types")
    .select("*")
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function ensureIncentiveType(name) {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Incentive type name is required.");
  }
  const { data, error } = await supabase
    .from("incentive_types")
    .upsert({ name: trimmed }, { onConflict: "name" })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** Same week range rules as getWeeklyDeductionsForRange (week_start_date = Monday). */
export async function getWeeklyIncentivesForRange(startDate, endDate) {
  const { data, error } = await supabase
    .from("employee_week_incentives")
    .select("*, employees(full_name), incentive_types(name)")
    .gte("week_start_date", startDate)
    .lte("week_start_date", endDate)
    .order("week_start_date", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function upsertWeeklyIncentive({
  id,
  employee_id,
  week_start_date,
  incentive_type_id,
  amount,
}) {
  const payload = {
    employee_id,
    week_start_date,
    incentive_type_id,
    amount: Number(amount ?? 0),
  };
  if (id) {
    const { error } = await supabase.from("employee_week_incentives").update(payload).eq("id", id);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from("employee_week_incentives").upsert(payload, {
    onConflict: "employee_id,week_start_date,incentive_type_id",
  });
  if (error) throw error;
}

export async function deleteWeeklyIncentive(rowId) {
  const { error } = await supabase.from("employee_week_incentives").delete().eq("id", rowId);
  if (error) throw error;
}

const ABSENT_NOTE = "Absent";

function isAbsentNote(note) {
  return typeof note === "string" && note.trim().toLowerCase() === ABSENT_NOTE.toLowerCase();
}

/**
 * Quick attendance for the week roster: none (delete row), present (daily rate), absent (0 gross, note).
 * Clears deductions until edited on Pay & deductions (manual_adjustment stored as 0).
 */
export async function upsertRosterAttendance({
  employee_id,
  entry_date,
  status,
  daily_rate,
}) {
  const { data: existing, error: selectError } = await supabase
    .from("payroll_entries")
    .select("id")
    .eq("employee_id", employee_id)
    .eq("entry_date", entry_date)
    .maybeSingle();
  if (selectError) throw selectError;

  if (status === "none") {
    if (existing) await deletePayrollEntry(existing.id);
    return;
  }

  const grossPay = status === "present" ? Number(daily_rate ?? 0) : 0;
  const note = status === "absent" ? ABSENT_NOTE : null;

  if (!existing) {
    await createPayrollEntry({
      employee_id,
      entry_date,
      gross_pay: grossPay,
      note,
      manual_adjustment: 0,
      deductions: [],
    });
    return;
  }

  await updatePayrollEntry({
    id: existing.id,
    employee_id,
    entry_date,
    gross_pay: grossPay,
    note,
    manual_adjustment: 0,
    deductions: [],
  });
}

