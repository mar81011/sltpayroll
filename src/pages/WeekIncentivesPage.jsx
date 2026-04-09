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
import WeeklyIncentiveDialog from "../components/WeeklyIncentiveDialog";
import {
  deleteWeeklyIncentive,
  ensureIncentiveType,
  getEmployees,
  getIncentiveTypes,
  getWeeklyIncentivesForRange,
  upsertWeeklyIncentive,
} from "../lib/supabaseClient";
import { WEEK_STARTS_ON, toISODate } from "../lib/payrollCalculator";

const EMPLOYEE_PAGE_SIZE_DEFAULT = 20;

/**
 * Weekly incentives (bonuses): same flow as Pay & deductions, separate types table.
 */
export default function WeekIncentivesPage({ onDataChanged }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const [weekAnchor, setWeekAnchor] = useState(new Date());
  const [weekRows, setWeekRows] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [incentiveTypes, setIncentiveTypes] = useState([]);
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
        getWeeklyIncentivesForRange(weekStartStr, weekStartStr),
        getEmployees(),
        getIncentiveTypes(),
      ]);
      setWeekRows(rowsData);
      setEmployees(employeesData);
      setIncentiveTypes(typesData);
    } catch (loadError) {
      setError(
        loadError.message ??
          "Failed to load weekly incentives. Apply the latest supabase/schema.sql if tables are missing.",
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

  const handleCreateIncentiveType = async (name) => {
    try {
      const created = await ensureIncentiveType(name);
      setIncentiveTypes((prev) => {
        if (prev.some((item) => item.id === created.id)) return prev;
        return [...prev, created].sort((a, b) => a.name.localeCompare(b.name));
      });
      return created;
    } catch (createError) {
      setError(createError.message ?? "Failed to create incentive type.");
      return null;
    }
  };

  const saveEmployeeIncentives = async (employeeId, lines) => {
    const positiveTypes = new Set(
      lines.filter((l) => l.incentive_type_id && Number(l.amount) > 0).map((l) => l.incentive_type_id),
    );
    const existing = weekRows.filter((r) => r.employee_id === employeeId);

    for (const row of existing) {
      if (!positiveTypes.has(row.incentive_type_id)) {
        await deleteWeeklyIncentive(row.id);
      }
    }
    for (const line of lines) {
      if (!line.incentive_type_id || Number(line.amount) <= 0) continue;
      await upsertWeeklyIncentive({
        employee_id: employeeId,
        week_start_date: weekStartStr,
        incentive_type_id: line.incentive_type_id,
        amount: line.amount,
      });
    }
  };

  const handleSaveDialog = async (employeeId, lines) => {
    try {
      await saveEmployeeIncentives(employeeId, lines);
      setDialogOpen(false);
      setDialogEmployee(null);
      await loadData();
      onDataChanged?.();
      setSuccessMessage("Weekly incentives saved.");
    } catch (saveError) {
      setError(saveError.message ?? "Could not save weekly incentives.");
    }
  };

  const weekTitle = `${format(weekStart, "MMM d")} – ${format(weekEnd, "MMM d, yyyy")}`;
  const weekLabelShort = format(weekStart, "MMM d, yyyy");

  const summaryForEmployee = (empId) => {
    const rows = byEmployee.get(empId) ?? [];
    if (!rows.length) return { text: "—", total: 0 };
    const parts = rows.map(
      (r) => `${r.incentive_types?.name ?? "?"}: ${Number(r.amount ?? 0).toFixed(2)}`,
    );
    const total = rows.reduce((s, r) => s + Number(r.amount ?? 0), 0);
    return { text: parts.join(" · "), total };
  };

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h4" gutterBottom>
          Incentives
        </Typography>
        <Typography color="text.secondary" variant="body2" sx={{ maxWidth: 720 }}>
          Weekly bonuses and other positive adjustments. Create types as you need (e.g. performance bonus). Amounts
          count toward net pay on the dashboard and printed payslips for the selected period.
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
                        Total incentives: PHP {total.toFixed(2)}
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
                        Update incentives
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
                      <TableCell>Incentives (this week)</TableCell>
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
                              Update incentives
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

      <WeeklyIncentiveDialog
        open={dialogOpen && Boolean(dialogEmployee)}
        weekLabel={weekLabelShort}
        employee={dialogEmployee}
        incentiveTypes={incentiveTypes}
        existingRows={weekRows}
        onClose={() => {
          setDialogOpen(false);
          setDialogEmployee(null);
        }}
        onSave={handleSaveDialog}
        onCreateIncentiveType={handleCreateIncentiveType}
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
