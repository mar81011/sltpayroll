import { useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Link,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers";
import { eachDayOfInterval, endOfWeek, format, parseISO, startOfWeek } from "date-fns";
import { getEmployees, getPayrollEntriesByRange, upsertRosterAttendance } from "../lib/supabaseClient";
import {
  WEEK_STARTS_ON,
  rosterCellKind,
  rosterNextTapHint,
  nextRosterUpsertStatus,
  toISODate,
} from "../lib/payrollCalculator";

function chipVisuals(kind) {
  if (kind === "sundayOff") {
    return { label: "—", color: "default", variant: "outlined" };
  }
  if (kind === "implicitPresent") {
    return { label: "Present", color: "success", variant: "outlined" };
  }
  if (kind === "absent") {
    return { label: "Absent", color: "error", variant: "filled" };
  }
  return { label: "Present", color: "success", variant: "filled" };
}

export default function WeeklyRosterPage({ onDataChanged }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const [weekAnchor, setWeekAnchor] = useState(new Date());
  const [employees, setEmployees] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [savingKey, setSavingKey] = useState(null);

  const weekStart = useMemo(
    () => startOfWeek(weekAnchor, { weekStartsOn: WEEK_STARTS_ON }),
    [weekAnchor],
  );
  const weekEnd = useMemo(
    () => endOfWeek(weekAnchor, { weekStartsOn: WEEK_STARTS_ON }),
    [weekAnchor],
  );
  const rangeStart = useMemo(() => toISODate(weekStart), [weekStart]);
  const rangeEnd = useMemo(() => toISODate(weekEnd), [weekEnd]);
  const weekDays = useMemo(
    () => eachDayOfInterval({ start: weekStart, end: weekEnd }),
    [weekStart, weekEnd],
  );

  const entryMap = useMemo(() => {
    const map = new Map();
    for (const row of entries) {
      map.set(`${row.employee_id}|${row.entry_date}`, row);
    }
    return map;
  }, [entries]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [empRows, entryRows] = await Promise.all([
        getEmployees(),
        getPayrollEntriesByRange(rangeStart, rangeEnd),
      ]);
      setEmployees(empRows);
      setEntries(entryRows);
    } catch (loadError) {
      setError(loadError.message ?? "Failed to load roster.");
    } finally {
      setLoading(false);
    }
  }, [rangeStart, rangeEnd]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCellClick = async (employee, dayStr, dayDate) => {
    const key = `${employee.id}|${dayStr}`;
    const existing = entryMap.get(key);
    const kind = rosterCellKind(existing, dayDate);
    const status = nextRosterUpsertStatus(kind, dayDate);
    try {
      setSavingKey(key);
      await upsertRosterAttendance({
        employee_id: employee.id,
        entry_date: dayStr,
        status,
        daily_rate: employee.daily_rate,
      });
      onDataChanged?.();
      await loadData();
      setSuccessMessage("Roster updated.");
    } catch (saveError) {
      setError(saveError.message ?? "Could not update attendance.");
    } finally {
      setSavingKey(null);
    }
  };

  const weekTitle = `${format(weekStart, "MMM d")} – ${format(weekEnd, "MMM d, yyyy")}`;

  if (loading && !employees.length) {
    return (
      <Box display="flex" justifyContent="center" py={6}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h4" gutterBottom>
          Week roster
        </Typography>
        <Typography color="text.secondary" variant="body2" sx={{ maxWidth: 760 }}>
          Week runs <strong>Monday → Sunday</strong>. <strong>Sunday</strong> defaults to <strong>—</strong> (no pay)
          until you mark Present. <strong>Mon–Sat</strong> default to Present for payroll (no fill button needed).
          Tap to change attendance; use{" "}
          <Link component={RouterLink} to="/pay-details" underline="hover">
            Pay & deductions
          </Link>{" "}
          for deductions and adjustments.
        </Typography>
      </Box>

      {error ? (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      ) : null}

      <Card>
        <CardContent>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ xs: "stretch", sm: "center" }}
            justifyContent="space-between"
            sx={{ mb: 2 }}
          >
            <DatePicker
              label="Week"
              value={weekAnchor}
              onChange={(value) => value && setWeekAnchor(value)}
              slotProps={{ textField: { size: "small" } }}
            />
            <Typography variant="subtitle1" sx={{ flex: 1, textAlign: { sm: "center" } }}>
              {weekTitle}
            </Typography>
          </Stack>

          {isMobile ? (
            <Stack spacing={2}>
              {employees.map((employee) => (
                <Card key={employee.id} variant="outlined">
                  <CardContent sx={{ py: 1.5, "&:last-child": { pb: 1.5 } }}>
                    <Typography fontWeight={600}>{employee.full_name}</Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {employee.role || "—"} · PHP {Number(employee.daily_rate ?? 0).toFixed(2)}/day
                    </Typography>
                    <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.5 }}>
                      {weekDays.map((day) => {
                        const dayStr = toISODate(day);
                        const dayDate = parseISO(`${dayStr}T12:00:00`);
                        const existing = entryMap.get(`${employee.id}|${dayStr}`);
                        const kind = rosterCellKind(existing, dayDate);
                        const { label, color, variant } = chipVisuals(kind);
                        const key = `${employee.id}|${dayStr}`;
                        const busy = savingKey === key;
                        const hint = rosterNextTapHint(kind, dayDate);
                        return (
                          <Tooltip
                            key={dayStr}
                            title={`${format(day, "EEE MMM d")} · Tap → ${hint}`}
                          >
                            <span>
                              <Chip
                                size="small"
                                label={busy ? <CircularProgress size={14} /> : `${format(day, "EEE")} ${label}`}
                                color={color}
                                variant={variant}
                                onClick={() => !busy && handleCellClick(employee, dayStr, dayDate)}
                                sx={{ minWidth: 108 }}
                              />
                            </span>
                          </Tooltip>
                        );
                      })}
                    </Stack>
                  </CardContent>
                </Card>
              ))}
              {!employees.length ? (
                <Typography color="text.secondary">No employees yet. Add them under Employees.</Typography>
              ) : null}
            </Stack>
          ) : (
            <TableContainer sx={{ maxHeight: "70vh", overflowX: "auto" }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ minWidth: 160, left: 0, zIndex: 3, bgcolor: "background.paper" }}>
                      Employee
                    </TableCell>
                    <TableCell sx={{ minWidth: 100 }}>Role</TableCell>
                    <TableCell align="right" sx={{ minWidth: 110 }}>
                      Daily rate
                    </TableCell>
                    {weekDays.map((day) => (
                      <TableCell key={toISODate(day)} align="center" sx={{ minWidth: 108 }}>
                        {format(day, "EEE")}
                        <Typography variant="caption" display="block" color="text.secondary">
                          {format(day, "MMM d")}
                        </Typography>
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {employees.map((employee) => (
                    <TableRow key={employee.id} hover>
                      <TableCell
                        sx={{
                          position: "sticky",
                          left: 0,
                          zIndex: 1,
                          bgcolor: "background.paper",
                          borderRight: 1,
                          borderColor: "divider",
                        }}
                      >
                        {employee.full_name}
                      </TableCell>
                      <TableCell>{employee.role || "—"}</TableCell>
                      <TableCell align="right">
                        PHP {Number(employee.daily_rate ?? 0).toFixed(2)}
                      </TableCell>
                      {weekDays.map((day) => {
                        const dayStr = toISODate(day);
                        const dayDate = parseISO(`${dayStr}T12:00:00`);
                        const existing = entryMap.get(`${employee.id}|${dayStr}`);
                        const kind = rosterCellKind(existing, dayDate);
                        const { label, color, variant } = chipVisuals(kind);
                        const key = `${employee.id}|${dayStr}`;
                        const busy = savingKey === key;
                        const hint = rosterNextTapHint(kind, dayDate);
                        return (
                          <TableCell key={dayStr} align="center">
                            <Tooltip title={`Tap → ${hint}`}>
                              <span>
                                <Chip
                                  size="small"
                                  label={busy ? <CircularProgress size={14} /> : label}
                                  color={color}
                                  variant={variant}
                                  onClick={() => !busy && handleCellClick(employee, dayStr, dayDate)}
                                  sx={{ minWidth: 72 }}
                                />
                              </span>
                            </Tooltip>
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                  {!employees.length ? (
                    <TableRow>
                      <TableCell colSpan={3 + weekDays.length}>
                        <Typography color="text.secondary">
                          No employees yet. Add them under Employees.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={4000}
        onClose={() => setSuccessMessage("")}
        message={successMessage}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </Stack>
  );
}
