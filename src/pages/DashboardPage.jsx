import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import PrintRoundedIcon from "@mui/icons-material/PrintRounded";
import { format } from "date-fns";
import { DatePicker } from "@mui/x-date-pickers";
import PayslipPrintGrid from "../components/PayslipPrintGrid";
import PayrollSummaryCards from "../components/PayrollSummaryCards";
import {
  getEmployees,
  getPayrollEntriesByRange,
  getWeeklyDeductionsForRange,
  getWeeklyIncentivesForRange,
} from "../lib/supabaseClient";
import {
  ABSENT_DEDUCTION_LABEL,
  formatDeductionDisplayName,
  getViewRange,
  summarizeEntries,
  toISODate,
} from "../lib/payrollCalculator";

export default function DashboardPage({ refreshKey }) {
  const [viewMode, setViewMode] = useState("weekly");
  const [referenceDate, setReferenceDate] = useState(new Date());
  const [entries, setEntries] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [weeklyDeductions, setWeeklyDeductions] = useState([]);
  const [weeklyIncentives, setWeeklyIncentives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [employeePage, setEmployeePage] = useState(0);
  const [employeeRowsPerPage, setEmployeeRowsPerPage] = useState(20);
  const [recentPage, setRecentPage] = useState(0);
  const [recentRowsPerPage, setRecentRowsPerPage] = useState(5);
  const [batchPrintAt, setBatchPrintAt] = useState(null);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const range = useMemo(
    () => getViewRange(viewMode, referenceDate),
    [viewMode, referenceDate],
  );

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError("");
        const startStr = toISODate(range.start);
        const endStr = toISODate(range.end);
        const [entriesData, employeesData] = await Promise.all([
          getPayrollEntriesByRange(startStr, endStr),
          getEmployees(),
        ]);
        let weeklyData = [];
        try {
          weeklyData = await getWeeklyDeductionsForRange(startStr, endStr);
        } catch {
          console.warn(
            "Weekly deductions could not be loaded. Apply the latest supabase/schema.sql in Supabase if you have not yet.",
          );
        }
        let weeklyInc = [];
        try {
          weeklyInc = await getWeeklyIncentivesForRange(startStr, endStr);
        } catch {
          console.warn(
            "Weekly incentives could not be loaded. Apply the latest supabase/schema.sql if incentive tables are missing.",
          );
        }
        setEntries(entriesData);
        setEmployees(employeesData);
        setWeeklyDeductions(weeklyData);
        setWeeklyIncentives(weeklyInc);
      } catch (loadError) {
        setError(loadError.message ?? "Failed to load dashboard data.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [refreshKey, range.end, range.start]);

  const rangeStartStr = useMemo(() => toISODate(range.start), [range.start]);
  const rangeEndStr = useMemo(() => toISODate(range.end), [range.end]);

  const summary = useMemo(
    () =>
      summarizeEntries(entries, {
        implicitWorkdayPresent: true,
        employees,
        rangeStart: rangeStartStr,
        rangeEnd: rangeEndStr,
        weeklyDeductionRows: weeklyDeductions,
        weeklyIncentiveRows: weeklyIncentives,
      }),
    [entries, employees, rangeStartStr, rangeEndStr, weeklyDeductions, weeklyIncentives],
  );
  const deductionBreakdown = useMemo(() => {
    const map = new Map();
    const add = (displayName, amount) => {
      const n = Number(amount ?? 0);
      if (!n) return;
      map.set(displayName, (map.get(displayName) ?? 0) + n);
    };
    for (const entry of entries) {
      for (const deduction of entry.employee_deductions ?? []) {
        const name = deduction.deduction_types?.name ?? "Other";
        add(formatDeductionDisplayName(name), deduction.amount);
      }
    }
    for (const wd of weeklyDeductions) {
      const name = wd.deduction_types?.name ?? "Other";
      add(formatDeductionDisplayName(name), wd.amount);
    }
    for (const row of summary.employeeRows) {
      add(ABSENT_DEDUCTION_LABEL, row.absentDeduction);
    }
    return [...map.entries()]
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [entries, weeklyDeductions, summary.employeeRows]);

  const incentiveBreakdown = useMemo(() => {
    const map = new Map();
    for (const wi of weeklyIncentives) {
      const name = wi.incentive_types?.name ?? "Other";
      const n = Number(wi.amount ?? 0);
      if (!n) continue;
      map.set(name, (map.get(name) ?? 0) + n);
    }
    return [...map.entries()]
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [weeklyIncentives]);

  useEffect(() => {
    const maxPage = Math.max(
      0,
      Math.ceil(summary.employeeRows.length / employeeRowsPerPage) - 1,
    );
    if (employeePage > maxPage) setEmployeePage(maxPage);
  }, [employeePage, employeeRowsPerPage, summary.employeeRows.length]);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(entries.length / recentRowsPerPage) - 1);
    if (recentPage > maxPage) setRecentPage(maxPage);
  }, [entries.length, recentPage, recentRowsPerPage]);

  const pagedEmployeeRows = useMemo(() => {
    const start = employeePage * employeeRowsPerPage;
    return summary.employeeRows.slice(start, start + employeeRowsPerPage);
  }, [employeePage, employeeRowsPerPage, summary.employeeRows]);

  const pagedRecentEntries = useMemo(() => {
    const start = recentPage * recentRowsPerPage;
    return entries.slice(start, start + recentRowsPerPage);
  }, [entries, recentPage, recentRowsPerPage]);

  const employeeDeductionMap = useMemo(() => {
    const byEmployee = new Map();
    const add = (employeeId, displayName, amount) => {
      const n = Number(amount ?? 0);
      if (!n) return;
      if (!byEmployee.has(employeeId)) byEmployee.set(employeeId, new Map());
      const breakdownMap = byEmployee.get(employeeId);
      breakdownMap.set(displayName, (breakdownMap.get(displayName) ?? 0) + n);
    };
    for (const entry of entries) {
      const employeeId = entry.employee_id;
      for (const deduction of entry.employee_deductions ?? []) {
        const name = deduction.deduction_types?.name ?? "Other";
        add(employeeId, formatDeductionDisplayName(name), deduction.amount);
      }
    }
    for (const wd of weeklyDeductions) {
      const name = wd.deduction_types?.name ?? "Other";
      add(wd.employee_id, formatDeductionDisplayName(name), wd.amount);
    }
    for (const row of summary.employeeRows) {
      add(row.employeeId, ABSENT_DEDUCTION_LABEL, row.absentDeduction);
    }

    const result = new Map();
    for (const [employeeId, map] of byEmployee.entries()) {
      const list = [...map.entries()]
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount);
      result.set(employeeId, list);
    }
    return result;
  }, [entries, weeklyDeductions, summary.employeeRows]);

  const employeeIncentiveMap = useMemo(() => {
    const byEmployee = new Map();
    for (const wi of weeklyIncentives) {
      const employeeId = wi.employee_id;
      const name = wi.incentive_types?.name ?? "Other";
      const n = Number(wi.amount ?? 0);
      if (!employeeId || !n) continue;
      if (!byEmployee.has(employeeId)) byEmployee.set(employeeId, new Map());
      const breakdownMap = byEmployee.get(employeeId);
      breakdownMap.set(name, (breakdownMap.get(name) ?? 0) + n);
    }
    const result = new Map();
    for (const [employeeId, map] of byEmployee.entries()) {
      const list = [...map.entries()]
        .map(([name, amount]) => ({ name, amount }))
        .sort((a, b) => b.amount - a.amount);
      result.set(employeeId, list);
    }
    return result;
  }, [weeklyIncentives]);

  const payslipPrintPages = useMemo(() => {
    const list = summary.employeeRows.map((row) => ({
      employeeName: row.employeeName,
      grossPay: row.grossPay,
      adjustments: row.adjustments,
      incentives: row.incentives,
      deductions: row.deductions,
      netPay: row.net,
      employeeDeductions: employeeDeductionMap.get(row.employeeId) ?? [],
      employeeIncentives: employeeIncentiveMap.get(row.employeeId) ?? [],
    }));
    const pages = [];
    for (let i = 0; i < list.length; i += 6) {
      pages.push(list.slice(i, i + 6));
    }
    return pages;
  }, [summary.employeeRows, employeeDeductionMap, employeeIncentiveMap]);

  useEffect(() => {
    const onAfterPrint = () => setBatchPrintAt(null);
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

  const printAllPayslips = () => {
    if (!summary.employeeRows.length) return;
    setBatchPrintAt(format(new Date(), "PPpp"));
    requestAnimationFrame(() => {
      window.print();
    });
  };

  return (
    <>
    <Stack
      spacing={2}
      sx={{
        "@media print": {
          display: "none",
        },
      }}
    >
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={1}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", md: "center" }}
      >
        <div>
          <Typography variant="h5">Dashboard</Typography>
          <Typography color="text.secondary">Current Period: {range.label}</Typography>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, maxWidth: 560 }}>
            Mon–Sat use each employee&apos;s daily rate when no entry exists, unless marked absent on the roster.
            Sunday is unpaid unless you add a row (roster or Pay & deductions).{" "}
            Use the print icon beside <strong>Today</strong> to print every employee for this period—six mini slips per
            letter page (3×2 grid, cut on dashed lines).
          </Typography>
        </div>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "stretch", sm: "center" }}>
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel id="view-mode">View</InputLabel>
            <Select
              labelId="view-mode"
              value={viewMode}
              label="View"
              onChange={(event) => setViewMode(event.target.value)}
            >
              <MenuItem value="weekly">Weekly</MenuItem>
              <MenuItem value="monthly">Monthly</MenuItem>
            </Select>
          </FormControl>
          <DatePicker
            label={viewMode === "weekly" ? "Week Reference Date" : "Month"}
            value={referenceDate}
            onChange={(value) => {
              if (value) setReferenceDate(value);
            }}
            views={viewMode === "monthly" ? ["year", "month"] : ["year", "month", "day"]}
            slotProps={{ textField: { size: "small", fullWidth: true } }}
          />
          <Button variant="outlined" onClick={() => setReferenceDate(new Date())}>
            Today
          </Button>
          <Tooltip title="Print all payslips (6 per page)">
            <span>
              <IconButton
                color="primary"
                onClick={printAllPayslips}
                disabled={loading || !summary.employeeRows.length}
                aria-label="Print all payslips"
                sx={{
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1,
                }}
              >
                <PrintRoundedIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>
      </Stack>

      {loading ? (
        <Stack alignItems="center" py={4}>
          <CircularProgress />
        </Stack>
      ) : (
        <>
          <PayrollSummaryCards
            summary={summary}
            deductionBreakdown={deductionBreakdown}
            incentiveBreakdown={incentiveBreakdown}
            viewMode={viewMode}
          />
          <Card variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="h6">Employee Breakdown</Typography>
                <Typography variant="body2" color="text.secondary">
                  Employees: {summary.employeeRows.length}
                </Typography>
              </Stack>
              {!summary.employeeRows.length ? (
                <Typography color="text.secondary">
                  No employees yet. Add employees to start payroll tracking.
                </Typography>
              ) : isMobile ? (
                <Stack spacing={1.5}>
                  {pagedEmployeeRows.map((row) => (
                    <Paper key={row.employeeId} variant="outlined" sx={{ p: 1.5 }}>
                      <Typography fontWeight={600}>{row.employeeName}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Gross: PHP {row.grossPay.toFixed(2)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Adjustments: PHP {row.adjustments.toFixed(2)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Incentives: PHP {row.incentives.toFixed(2)}{" "}
                        <Tooltip
                          title={
                            (employeeIncentiveMap.get(row.employeeId) ?? []).length ? (
                              <Stack spacing={0.25}>
                                {(employeeIncentiveMap.get(row.employeeId) ?? []).map((item) => (
                                  <Typography key={item.name} variant="caption">
                                    {item.name}: PHP {item.amount.toFixed(2)}
                                  </Typography>
                                ))}
                              </Stack>
                            ) : (
                              <Typography variant="caption">No incentive lines this period.</Typography>
                            )
                          }
                          enterTouchDelay={0}
                          leaveTouchDelay={2500}
                        >
                          <IconButton size="small" sx={{ p: 0.25 }}>
                            <InfoOutlinedIcon fontSize="inherit" />
                          </IconButton>
                        </Tooltip>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Deductions: PHP {row.deductions.toFixed(2)}{" "}
                        <Tooltip
                          title={
                            (employeeDeductionMap.get(row.employeeId) ?? []).length ? (
                              <Stack spacing={0.25}>
                                {(employeeDeductionMap.get(row.employeeId) ?? []).map((item) => (
                                  <Typography key={item.name} variant="caption">
                                    {item.name}: PHP {item.amount.toFixed(2)}
                                  </Typography>
                                ))}
                              </Stack>
                            ) : (
                              <Typography variant="caption">No deduction details.</Typography>
                            )
                          }
                          enterTouchDelay={0}
                          leaveTouchDelay={2500}
                        >
                          <IconButton size="small" sx={{ p: 0.25 }}>
                            <InfoOutlinedIcon fontSize="inherit" />
                          </IconButton>
                        </Tooltip>
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Net: PHP {row.net.toFixed(2)}
                      </Typography>
                    </Paper>
                  ))}
                </Stack>
              ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ overflowX: "auto" }}>
                  <Table size="small" sx={{ minWidth: 760 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell>Employee</TableCell>
                        <TableCell align="right">Gross Pay</TableCell>
                        <TableCell align="right">Adjustments</TableCell>
                        <TableCell align="right">Incentives</TableCell>
                        <TableCell align="right">Deductions</TableCell>
                        <TableCell align="right">Net</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pagedEmployeeRows.map((row) => (
                        <TableRow key={row.employeeId}>
                          <TableCell>{row.employeeName}</TableCell>
                          <TableCell align="right">PHP {row.grossPay.toFixed(2)}</TableCell>
                          <TableCell align="right">PHP {row.adjustments.toFixed(2)}</TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="flex-end">
                              <Typography variant="body2">PHP {row.incentives.toFixed(2)}</Typography>
                              <Tooltip
                                title={
                                  (employeeIncentiveMap.get(row.employeeId) ?? []).length ? (
                                    <Stack spacing={0.25}>
                                      {(employeeIncentiveMap.get(row.employeeId) ?? []).map((item) => (
                                        <Typography key={item.name} variant="caption">
                                          {item.name}: PHP {item.amount.toFixed(2)}
                                        </Typography>
                                      ))}
                                    </Stack>
                                  ) : (
                                    <Typography variant="caption">No incentive lines this period.</Typography>
                                  )
                                }
                                enterTouchDelay={0}
                                leaveTouchDelay={2500}
                              >
                                <IconButton size="small" sx={{ p: 0.25 }}>
                                  <InfoOutlinedIcon fontSize="inherit" />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="flex-end">
                              <Typography variant="body2">PHP {row.deductions.toFixed(2)}</Typography>
                              <Tooltip
                                title={
                                  (employeeDeductionMap.get(row.employeeId) ?? []).length ? (
                                    <Stack spacing={0.25}>
                                      {(employeeDeductionMap.get(row.employeeId) ?? []).map((item) => (
                                        <Typography key={item.name} variant="caption">
                                          {item.name}: PHP {item.amount.toFixed(2)}
                                        </Typography>
                                      ))}
                                    </Stack>
                                  ) : (
                                    <Typography variant="caption">No deduction details.</Typography>
                                  )
                                }
                                enterTouchDelay={0}
                                leaveTouchDelay={2500}
                              >
                                <IconButton size="small" sx={{ p: 0.25 }}>
                                  <InfoOutlinedIcon fontSize="inherit" />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          </TableCell>
                          <TableCell align="right">PHP {row.net.toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
              {summary.employeeRows.length > 0 && (
                <TablePagination
                  component="div"
                  count={summary.employeeRows.length}
                  page={employeePage}
                  onPageChange={(_, nextPage) => setEmployeePage(nextPage)}
                  rowsPerPage={employeeRowsPerPage}
                  onRowsPerPageChange={(event) => {
                    setEmployeeRowsPerPage(Number(event.target.value));
                    setEmployeePage(0);
                  }}
                  rowsPerPageOptions={[10, 20, 50]}
                />
              )}
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardContent>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="h6">Recent Entries</Typography>
                <Typography variant="body2" color="text.secondary">
                  Entries: {entries.length}
                </Typography>
              </Stack>
              {!entries.length ? (
                <Typography variant="body2" color="text.secondary">
                  No payroll entries yet.
                </Typography>
              ) : (
                <Stack spacing={1.25}>
                  {pagedRecentEntries.map((entry) => (
                    <Paper key={entry.id} variant="outlined" sx={{ p: 1.25 }}>
                      <Typography variant="body2" fontWeight={600}>
                        {entry.employees?.full_name} - {format(new Date(entry.entry_date), "MMM d, yyyy")}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Daily Pay: PHP {Number(entry.gross_pay ?? 0).toFixed(2)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Adjustment: PHP {Number(entry.manual_adjustment ?? 0).toFixed(2)}
                      </Typography>
                    </Paper>
                  ))}
                  <Divider />
                  <TablePagination
                    component="div"
                    count={entries.length}
                    page={recentPage}
                    onPageChange={(_, nextPage) => setRecentPage(nextPage)}
                    rowsPerPage={recentRowsPerPage}
                    onRowsPerPageChange={(event) => {
                      setRecentRowsPerPage(Number(event.target.value));
                      setRecentPage(0);
                    }}
                    rowsPerPageOptions={[5, 10, 20]}
                  />
                </Stack>
              )}
            </CardContent>
          </Card>
        </>
      )}
      <Snackbar
        open={Boolean(error)}
        autoHideDuration={3500}
        onClose={() => setError("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert onClose={() => setError("")} severity="error" variant="filled">
          {error}
        </Alert>
      </Snackbar>
    </Stack>

    <Box
      sx={{
        display: "none",
        "@media print": {
          display: "block",
        },
      }}
    >
      {!loading && batchPrintAt && payslipPrintPages.length ? (
        <PayslipPrintGrid
          periodLabel={range.label}
          viewModeLabel={viewMode === "monthly" ? "Monthly" : "Weekly"}
          printedAt={batchPrintAt}
          pages={payslipPrintPages}
        />
      ) : null}
    </Box>
    </>
  );
}
