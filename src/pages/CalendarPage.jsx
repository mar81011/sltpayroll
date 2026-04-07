import { useEffect, useMemo, useState } from "react";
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
  TableHead,
  TableRow,
  TableContainer,
  TablePagination,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteRoundedIcon from "@mui/icons-material/DeleteRounded";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import { DatePicker } from "@mui/x-date-pickers";
import { format } from "date-fns";
import PayrollEntryDialog from "../components/PayrollEntryDialog";
import {
  createPayrollEntry,
  deletePayrollEntry,
  ensureDeductionType,
  getDeductionTypes,
  getEmployees,
  getPayrollEntriesByDate,
  updatePayrollEntry,
} from "../lib/supabaseClient";
import { toISODate } from "../lib/payrollCalculator";

export default function CalendarPage({ onDataChanged }) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [entries, setEntries] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [deductionTypes, setDeductionTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [entryDialogOpen, setEntryDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const dateString = useMemo(() => toISODate(selectedDate), [selectedDate]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      const [entriesData, employeesData, deductionTypesData] = await Promise.all([
        getPayrollEntriesByDate(dateString),
        getEmployees(),
        getDeductionTypes(),
      ]);
      setEntries(entriesData);
      setEmployees(employeesData);
      setDeductionTypes(deductionTypesData);
    } catch (loadError) {
      setError(loadError.message ?? "Failed to load calendar data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [dateString]);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(entries.length / rowsPerPage) - 1);
    if (page > maxPage) setPage(maxPage);
  }, [entries.length, page, rowsPerPage]);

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
    try {
      if (editingEntry?.id) {
        await updatePayrollEntry({
          id: editingEntry.id,
          ...form,
          entry_date: dateString,
        });
      } else {
        await createPayrollEntry({
          ...form,
          entry_date: dateString,
        });
      }
      setEntryDialogOpen(false);
      setEditingEntry(null);
      await loadData();
      onDataChanged();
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
      onDataChanged();
      setSuccessMessage("Payroll entry deleted.");
    } catch (deleteError) {
      setError(deleteError.message ?? "Failed to delete payroll entry.");
    }
  };

  const pagedEntries = useMemo(() => {
    const start = page * rowsPerPage;
    return entries.slice(start, start + rowsPerPage);
  }, [entries, page, rowsPerPage]);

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

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "center" }}
      >
        <Typography variant="h5">Calendar Entries</Typography>
        <Button
          variant="contained"
          onClick={() => {
            setEditingEntry(null);
            setEntryDialogOpen(true);
          }}
          disabled={!employees.length}
        >
          Add Entry
        </Button>
      </Stack>

      <Card variant="outlined">
        <CardContent>
          <Stack spacing={2}>
            <DatePicker
              label="Select Date"
              value={selectedDate}
              onChange={(value) => {
                if (value) setSelectedDate(value);
              }}
            />

            {loading ? (
              <Stack alignItems="center" py={2}>
                <CircularProgress />
              </Stack>
            ) : !entries.length ? (
              <Typography color="text.secondary">
                No entries on {format(selectedDate, "MMMM d, yyyy")}.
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
                      <Typography variant="body2" color="text.secondary">
                        Daily Pay: PHP {Number(entry.gross_pay ?? 0).toFixed(2)}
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
                        Note: {entry.note || "-"}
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
                <Table size="small" sx={{ minWidth: 760 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Employee</TableCell>
                      <TableCell align="right">Daily Pay</TableCell>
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
                          <TableCell>{entry.employees?.full_name}</TableCell>
                          <TableCell align="right">PHP {Number(entry.gross_pay ?? 0).toFixed(2)}</TableCell>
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
            {!loading && entries.length > 0 && (
              <TablePagination
                component="div"
                count={entries.length}
                page={page}
                onPageChange={(_, nextPage) => setPage(nextPage)}
                rowsPerPage={rowsPerPage}
                onRowsPerPageChange={(event) => {
                  setRowsPerPage(Number(event.target.value));
                  setPage(0);
                }}
                rowsPerPageOptions={[5, 10, 20]}
              />
            )}
          </Stack>
        </CardContent>
      </Card>

      <PayrollEntryDialog
        open={entryDialogOpen}
        dateLabel={format(selectedDate, "MMMM d, yyyy")}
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
