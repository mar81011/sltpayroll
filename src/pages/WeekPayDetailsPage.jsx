import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  IconButton,
  Paper,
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
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteRoundedIcon from "@mui/icons-material/DeleteRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { DatePicker } from "@mui/x-date-pickers";
import { endOfWeek, format, startOfWeek } from "date-fns";
import PayrollEntryDialog from "../components/PayrollEntryDialog";
import {
  createPayrollEntry,
  deletePayrollEntry,
  ensureDeductionType,
  getDeductionTypes,
  getEmployees,
  getPayrollEntriesByRange,
  updatePayrollEntry,
} from "../lib/supabaseClient";
import { WEEK_STARTS_ON, toISODate } from "../lib/payrollCalculator";

/**
 * Edit gross pay, manual adjustments, and per-day deductions for the selected week.
 * (Replaces the old single-day Calendar view.)
 */
export default function WeekPayDetailsPage({ onDataChanged }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [weekAnchor, setWeekAnchor] = useState(new Date());
  const [newEntryDate, setNewEntryDate] = useState(() => new Date());
  const [entries, setEntries] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [deductionTypes, setDeductionTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [entryDialogOpen, setEntryDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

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

  const sortedEntries = useMemo(() => {
    return [...entries].sort((a, b) => {
      const da = a.entry_date ?? "";
      const db = b.entry_date ?? "";
      if (da !== db) return db.localeCompare(da);
      const na = a.employees?.full_name ?? "";
      const nb = b.employees?.full_name ?? "";
      return na.localeCompare(nb);
    });
  }, [entries]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const [entriesData, employeesData, deductionTypesData] = await Promise.all([
        getPayrollEntriesByRange(rangeStart, rangeEnd),
        getEmployees(),
        getDeductionTypes(),
      ]);
      setEntries(entriesData);
      setEmployees(employeesData);
      setDeductionTypes(deductionTypesData);
    } catch (loadError) {
      setError(loadError.message ?? "Failed to load entries.");
    } finally {
      setLoading(false);
    }
  }, [rangeStart, rangeEnd]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setNewEntryDate((prev) => {
      if (prev < weekStart || prev > weekEnd) return weekStart;
      return prev;
    });
  }, [weekStart, weekEnd]);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(sortedEntries.length / rowsPerPage) - 1);
    if (page > maxPage) setPage(maxPage);
  }, [sortedEntries.length, page, rowsPerPage]);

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

  const handleSaveEntry = async (form) => {
    const entryDate = editingEntry?.entry_date ?? toISODate(newEntryDate);
    try {
      if (editingEntry?.id) {
        await updatePayrollEntry({
          id: editingEntry.id,
          ...form,
          entry_date: entryDate,
        });
      } else {
        await createPayrollEntry({
          ...form,
          entry_date: entryDate,
        });
      }
      setEntryDialogOpen(false);
      setEditingEntry(null);
      await loadData();
      onDataChanged?.();
      setSuccessMessage(editingEntry?.id ? "Payroll entry updated." : "Payroll entry added.");
    } catch (saveError) {
      setError(saveError.message ?? "Failed to save payroll entry.");
    }
  };

  const handleDeleteEntry = async (entry) => {
    const confirmed = window.confirm("Delete this payroll entry?");
    if (!confirmed) return;

    try {
      await deletePayrollEntry(entry.id);
      await loadData();
      onDataChanged?.();
      setSuccessMessage("Payroll entry deleted.");
    } catch (deleteError) {
      setError(deleteError.message ?? "Failed to delete payroll entry.");
    }
  };

  const getDeductionSummary = (entry) => {
    const map = new Map();
    for (const item of entry.employee_deductions ?? []) {
      const name = item.deduction_types?.name ?? "Other";
      const amount = Number(item.amount ?? 0);
      map.set(name, (map.get(name) ?? 0) + amount);
    }
    return [...map.entries()]
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);
  };

  const pagedEntries = useMemo(() => {
    const start = page * rowsPerPage;
    return sortedEntries.slice(start, start + rowsPerPage);
  }, [sortedEntries, page, rowsPerPage]);

  const weekTitle = `${format(weekStart, "MMM d")} – ${format(weekEnd, "MMM d, yyyy")}`;
  const dialogDateLabel = editingEntry
    ? format(new Date(editingEntry.entry_date + "T12:00:00"), "MMMM d, yyyy")
    : format(newEntryDate, "MMMM d, yyyy");

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h4" gutterBottom>
          Pay & deductions
        </Typography>
        <Typography color="text.secondary" variant="body2" sx={{ maxWidth: 720 }}>
          All payroll rows for the selected week. Use this screen for <strong>deductions</strong>, manual
          adjustments, one-off pay changes, and notes. Mark attendance faster on{" "}
          <strong>Week roster</strong>.
        </Typography>
      </Box>

      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              alignItems={{ xs: "stretch", sm: "center" }}
              flexWrap="wrap"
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
              <DatePicker
                label="Date for new entry"
                value={newEntryDate}
                onChange={(value) => value && setNewEntryDate(value)}
                minDate={weekStart}
                maxDate={weekEnd}
                slotProps={{ textField: { size: "small" } }}
              />
              <Button
                variant="contained"
                onClick={() => {
                  setEditingEntry(null);
                  setEntryDialogOpen(true);
                }}
                disabled={!employees.length}
              >
                Add entry
              </Button>
            </Stack>

            {loading ? (
              <Stack alignItems="center" py={2}>
                <CircularProgress />
              </Stack>
            ) : !sortedEntries.length ? (
              <Typography color="text.secondary">
                No payroll rows for this week. Add one above, or use Week roster (Mon–Sat count automatically on the
          dashboard).
              </Typography>
            ) : isMobile ? (
              <Stack spacing={1.5}>
                {pagedEntries.map((entry) => {
                  const deductions = (entry.employee_deductions ?? []).reduce(
                    (sum, item) => sum + Number(item.amount ?? 0),
                    0,
                  );
                  return (
                    <Paper key={entry.id} variant="outlined" sx={{ p: 1.5 }}>
                      <Typography fontWeight={600}>{entry.employees?.full_name}</Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {format(new Date(entry.entry_date + "T12:00:00"), "EEE, MMM d, yyyy")}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Daily pay: PHP {Number(entry.gross_pay ?? 0).toFixed(2)}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Adjustment: PHP {Number(entry.manual_adjustment ?? 0).toFixed(2)}
                      </Typography>
                      <Stack direction="row" spacing={0.5} alignItems="center">
                        <Typography variant="body2" color="text.secondary">
                          Deductions: PHP {deductions.toFixed(2)}
                        </Typography>
                        <Tooltip
                          title={
                            getDeductionSummary(entry).length ? (
                              <Stack spacing={0.25}>
                                {getDeductionSummary(entry).map((item) => (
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
                      <Typography variant="body2" color="text.secondary">
                        Note: {entry.note || "—"}
                      </Typography>
                      <Divider sx={{ my: 1 }} />
                      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
                        <Tooltip title="Edit">
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => {
                              setEditingEntry(entry);
                              setEntryDialogOpen(true);
                            }}
                          >
                            <EditRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDeleteEntry(entry)}
                          >
                            <DeleteRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </Paper>
                  );
                })}
              </Stack>
            ) : (
              <TableContainer component={Paper} variant="outlined" sx={{ overflowX: "auto" }}>
                <Table size="small" sx={{ minWidth: 820 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Date</TableCell>
                      <TableCell>Employee</TableCell>
                      <TableCell align="right">Daily pay</TableCell>
                      <TableCell align="right">Adjustment</TableCell>
                      <TableCell align="right">Deductions</TableCell>
                      <TableCell>Note</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pagedEntries.map((entry) => {
                      const deductions = (entry.employee_deductions ?? []).reduce(
                        (sum, item) => sum + Number(item.amount ?? 0),
                        0,
                      );

                      return (
                        <TableRow key={entry.id}>
                          <TableCell>
                            {format(new Date(entry.entry_date + "T12:00:00"), "MMM d, yyyy")}
                          </TableCell>
                          <TableCell>{entry.employees?.full_name}</TableCell>
                          <TableCell align="right">
                            PHP {Number(entry.gross_pay ?? 0).toFixed(2)}
                          </TableCell>
                          <TableCell align="right">
                            PHP {Number(entry.manual_adjustment ?? 0).toFixed(2)}
                          </TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="flex-end">
                              <Typography variant="body2">PHP {deductions.toFixed(2)}</Typography>
                              <Tooltip
                                title={
                                  getDeductionSummary(entry).length ? (
                                    <Stack spacing={0.25}>
                                      {getDeductionSummary(entry).map((item) => (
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
                          <TableCell>{entry.note ?? ""}</TableCell>
                          <TableCell align="right">
                            <Tooltip title="Edit">
                              <IconButton
                                size="small"
                                color="primary"
                                onClick={() => {
                                  setEditingEntry(entry);
                                  setEntryDialogOpen(true);
                                }}
                              >
                                <EditRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleDeleteEntry(entry)}
                              >
                                <DeleteRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
            {!loading && sortedEntries.length > 0 && (
              <TablePagination
                component="div"
                count={sortedEntries.length}
                page={page}
                onPageChange={(_, nextPage) => setPage(nextPage)}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={(event) => {
                  setRowsPerPage(Number(event.target.value));
                  setPage(0);
                }}
                rowsPerPageOptions={[5, 10, 20, 50]}
              />
            )}
          </Stack>
        </CardContent>
      </Card>

      <PayrollEntryDialog
        open={entryDialogOpen}
        dateLabel={dialogDateLabel}
        employees={employees}
        deductionTypes={deductionTypes}
        initialEntry={editingEntry}
        onCreateDeductionType={handleCreateDeductionType}
        onClose={() => {
          setEntryDialogOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveEntry}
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
  );
}
