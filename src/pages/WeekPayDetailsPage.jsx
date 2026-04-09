import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers";
import { endOfWeek, format, startOfWeek } from "date-fns";
import WeeklyDeductionDialog from "../components/WeeklyDeductionDialog";
import {
  deleteWeeklyDeduction,
  ensureDeductionType,
  getDeductionTypes,
  getEmployees,
  getWeeklyDeductionsForRange,
  upsertWeeklyDeduction,
} from "../lib/supabaseClient";
import { formatDeductionDisplayName, WEEK_STARTS_ON, toISODate } from "../lib/payrollCalculator";

const EMPLOYEE_PAGE_SIZE_DEFAULT = 20;

/**
 * Weekly deductions: all employees listed; update deductions per employee (multi-row).
 */
export default function WeekPayDetailsPage({ onDataChanged }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const [weekAnchor, setWeekAnchor] = useState(new Date());
  const [weekRows, setWeekRows] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [deductionTypes, setDeductionTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogEmployee, setDialogEmployee] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(EMPLOYEE_PAGE_SIZE_DEFAULT);

  const weekStart = useMemo(
    () => startOfWeek(weekAnchor, { weekStartsOn: WEEK_STARTS_ON }),
    [weekAnchor],
  );
  const weekEnd = useMemo(
    () => endOfWeek(weekAnchor, { weekStartsOn: WEEK_STARTS_ON }),
    [weekAnchor],
  );
  const weekStartStr = useMemo(() => toISODate(weekStart), [weekStart]);

  const byEmployee = useMemo(() => {
    const map = new Map();
    for (const row of weekRows) {
      const id = row.employee_id;
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(row);
    }
    return map;
  }, [weekRows]);

  const sortedEmployees = useMemo(() => {
    return [...employees].sort((a, b) =>
      (a.full_name ?? "").localeCompare(b.full_name ?? ""),
    );
  }, [employees]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [rowsData, employeesData, typesData] = await Promise.all([
        getWeeklyDeductionsForRange(weekStartStr, weekStartStr),
        getEmployees(),
        getDeductionTypes(),
      ]);
      setWeekRows(rowsData);
      setEmployees(employeesData);
      setDeductionTypes(typesData);
    } catch (loadError) {
      setError(
        loadError.message ??
          "Failed to load weekly deductions. Run the latest supabase/schema.sql if this table is missing.",
      );
    } finally {
      setLoading(false);
    }
  }, [weekStartStr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(sortedEmployees.length / rowsPerPage) - 1);
    if (page > maxPage) setPage(maxPage);
  }, [sortedEmployees.length, page, rowsPerPage]);

  const pagedEmployees = useMemo(() => {
    const start = page * rowsPerPage;
    return sortedEmployees.slice(start, start + rowsPerPage);
  }, [sortedEmployees, page, rowsPerPage]);

  const handleCreateDeductionType = async (name) => {
    try {
      const created = await ensureDeductionType(name);
      setDeductionTypes((prev) => {
        if (prev.some((item) => item.id === created.id)) return prev;
        return [...prev, created].sort((a, b) => a.name.localeCompare(b.name));
      });
      return created;
    } catch (createError) {
      setError(createError.message ?? "Failed to create deduction type.");
      return null;
    }
  };

  const saveEmployeeDeductions = async (employeeId, lines) => {
    const positiveTypes = new Set(
      lines.filter((l) => l.deduction_type_id && Number(l.amount) > 0).map((l) => l.deduction_type_id),
    );
    const existing = weekRows.filter((r) => r.employee_id === employeeId);

    for (const row of existing) {
      if (!positiveTypes.has(row.deduction_type_id)) {
        await deleteWeeklyDeduction(row.id);
      }
    }
    for (const line of lines) {
      if (!line.deduction_type_id || Number(line.amount) <= 0) continue;
      await upsertWeeklyDeduction({
        employee_id: employeeId,
        week_start_date: weekStartStr,
        deduction_type_id: line.deduction_type_id,
        amount: line.amount,
      });
    }
  };

  const handleSaveDialog = async (employeeId, lines) => {
    try {
      await saveEmployeeDeductions(employeeId, lines);
      setDialogOpen(false);
      setDialogEmployee(null);
      await loadData();
      onDataChanged?.();
      setSuccessMessage("Weekly deductions saved.");
    } catch (saveError) {
      setError(saveError.message ?? "Could not save weekly deductions.");
    }
  };

  const weekTitle = `${format(weekStart, "MMM d")} – ${format(weekEnd, "MMM d, yyyy")}`;
  const weekLabelShort = format(weekStart, "MMM d, yyyy");

  const summaryForEmployee = (empId) => {
    const rows = byEmployee.get(empId) ?? [];
    if (!rows.length) return { text: "—", total: 0 };
    const parts = rows.map(
      (r) =>
        `${formatDeductionDisplayName(r.deduction_types?.name ?? "?")}: ${Number(r.amount ?? 0).toFixed(2)}`,
    );
    const total = rows.reduce((s, r) => s + Number(r.amount ?? 0), 0);
    return { text: parts.join(" · "), total };
  };

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h4" gutterBottom>
          Pay & deductions
        </Typography>
        <Typography color="text.secondary" variant="body2" sx={{ maxWidth: 720 }}>
          Every employee is listed for the selected week. Use <strong>Update deductions</strong> to add multiple
          deduction lines (SSS, loans, etc.) at once. Amounts apply to the whole week on the dashboard and payslip.
        </Typography>
      </Box>

      {error ? (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      ) : null}

      <Card variant="outlined">
        <CardContent>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ xs: "stretch", sm: "center" }}
            flexWrap="wrap"
            sx={{ mb: 2 }}
          >
            <DatePicker
              label="Week"
              value={weekAnchor}
              onChange={(value) => value && setWeekAnchor(value)}
              slotProps={{ textField: { size: "small" } }}
            />
            <Typography variant="subtitle1" sx={{ flex: 1 }}>
              {weekTitle}
            </Typography>
          </Stack>

          {loading ? (
            <Stack alignItems="center" py={3}>
              <CircularProgress />
            </Stack>
          ) : !sortedEmployees.length ? (
            <Typography color="text.secondary">No employees yet. Add them under Employees.</Typography>
          ) : isMobile ? (
            <Stack spacing={1.5}>
              {pagedEmployees.map((emp) => {
                const { text, total } = summaryForEmployee(emp.id);
                return (
                  <Card key={emp.id} variant="outlined">
                    <CardContent sx={{ py: 1.5, "&:last-child": { pb: 1.5 } }}>
                      <Typography fontWeight={600}>{emp.full_name}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                        {text}
                      </Typography>
                      <Typography variant="body2" sx={{ mt: 0.5 }}>
                        Total deductions: PHP {total.toFixed(2)}
                      </Typography>
                      <Button
                        size="small"
                        variant="contained"
                        sx={{ mt: 1 }}
                        onClick={() => {
                          setDialogEmployee(emp);
                          setDialogOpen(true);
                        }}
                      >
                        Update deductions
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
              <TablePagination
                component="div"
                count={sortedEmployees.length}
                page={page}
                onPageChange={(_, p) => setPage(p)}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setPage(0);
                }}
                rowsPerPageOptions={[10, 20, 50]}
              />
            </Stack>
          ) : (
            <>
              <TableContainer>
                <Table size="small" sx={{ minWidth: 560 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Employee</TableCell>
                      <TableCell>Deductions (this week)</TableCell>
                      <TableCell align="right">Total</TableCell>
                      <TableCell align="right"> </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pagedEmployees.map((emp) => {
                      const { text, total } = summaryForEmployee(emp.id);
                      return (
                        <TableRow key={emp.id} hover>
                          <TableCell>{emp.full_name}</TableCell>
                          <TableCell>
                            <Typography variant="body2" color="text.secondary">
                              {text}
                            </Typography>
                          </TableCell>
                          <TableCell align="right">PHP {total.toFixed(2)}</TableCell>
                          <TableCell align="right">
                            <Button
                              size="small"
                              variant="contained"
                              onClick={() => {
                                setDialogEmployee(emp);
                                setDialogOpen(true);
                              }}
                            >
                              Update deductions
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
              <TablePagination
                component="div"
                count={sortedEmployees.length}
                page={page}
                onPageChange={(_, p) => setPage(p)}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setPage(0);
                }}
                rowsPerPageOptions={[10, 20, 50]}
              />
            </>
          )}
        </CardContent>
      </Card>

      <WeeklyDeductionDialog
        open={dialogOpen && Boolean(dialogEmployee)}
        weekLabel={weekLabelShort}
        employee={dialogEmployee}
        deductionTypes={deductionTypes}
        existingRows={weekRows}
        onClose={() => {
          setDialogOpen(false);
          setDialogEmployee(null);
        }}
        onSave={handleSaveDialog}
        onCreateDeductionType={handleCreateDeductionType}
      />

      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={2500}
        onClose={() => setSuccessMessage("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert onClose={() => setSuccessMessage("")} severity="success" variant="filled">
          {successMessage}
        </Alert>
      </Snackbar>
    </Stack>
  );
}
