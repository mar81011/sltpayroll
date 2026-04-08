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
import EmployeeFormDialog from "../components/EmployeeFormDialog";
import { deleteEmployee, getEmployees, upsertEmployee } from "../lib/supabaseClient";

export default function EmployeesPage({ onDataChanged }) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const loadEmployees = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getEmployees();
      setEmployees(data);
    } catch (loadError) {
      setError(loadError.message ?? "Failed to load employees.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  useEffect(() => {
    const maxPage = Math.max(0, Math.ceil(employees.length / rowsPerPage) - 1);
    if (page > maxPage) setPage(maxPage);
  }, [employees.length, page, rowsPerPage]);

  const handleSave = async (employee) => {
    try {
      await upsertEmployee(employee);
      setDialogOpen(false);
      setEditingEmployee(null);
      await loadEmployees();
      onDataChanged();
      setSuccessMessage(employee.id ? "Employee updated." : "Employee added.");
    } catch (saveError) {
      setError(saveError.message ?? "Failed to save employee.");
    }
  };

  const handleDelete = async (employee) => {
    const confirmed = window.confirm(
      `Delete ${employee.full_name}? This will also remove their payroll entries.`,
    );
    if (!confirmed) return;

    try {
      await deleteEmployee(employee.id);
      await loadEmployees();
      onDataChanged();
      setSuccessMessage("Employee deleted.");
    } catch (deleteError) {
      setError(deleteError.message ?? "Failed to delete employee.");
    }
  };

  const pagedEmployees = useMemo(() => {
    const start = page * rowsPerPage;
    return employees.slice(start, start + rowsPerPage);
  }, [employees, page, rowsPerPage]);

  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        justifyContent="space-between"
        alignItems={{ xs: "stretch", sm: "center" }}
      >
        <Typography variant="h5">Employees</Typography>
        <Button
          variant="contained"
          onClick={() => {
            setEditingEmployee(null);
            setDialogOpen(true);
          }}
        >
          Add Employee
        </Button>
      </Stack>

      <Card variant="outlined">
        <CardContent>
          {loading ? (
            <Stack alignItems="center" py={4}>
              <CircularProgress />
            </Stack>
          ) : !employees.length ? (
            <Typography color="text.secondary">No employees yet.</Typography>
          ) : isMobile ? (
            <Stack spacing={1.5}>
              {pagedEmployees.map((employee) => (
                <Paper key={employee.id} variant="outlined" sx={{ p: 1.5 }}>
                  <Typography fontWeight={600}>{employee.full_name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Role: {employee.role || "N/A"}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Daily Rate: PHP {Number(employee.daily_rate ?? 0).toFixed(2)}
                  </Typography>
                  <Divider sx={{ my: 1 }} />
                  <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
                    <Tooltip title="Edit">
                      <IconButton
                        size="small"
                        color="primary"
                        onClick={() => {
                          setEditingEmployee(employee);
                          setDialogOpen(true);
                        }}
                      >
                        <EditRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => handleDelete(employee)}
                      >
                        <DeleteRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Paper>
              ))}
            </Stack>
          ) : (
            <TableContainer component={Paper} variant="outlined" sx={{ overflowX: "auto" }}>
              <Table size="small" sx={{ minWidth: 600 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell align="right">Default Daily Rate</TableCell>
                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pagedEmployees.map((employee) => (
                    <TableRow key={employee.id}>
                      <TableCell>{employee.full_name}</TableCell>
                      <TableCell>{employee.role}</TableCell>
                      <TableCell align="right">
                        PHP {Number(employee.daily_rate ?? 0).toFixed(2)}
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Edit">
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => {
                              setEditingEmployee(employee);
                              setDialogOpen(true);
                            }}
                          >
                            <EditRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleDelete(employee)}
                          >
                            <DeleteRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
          {!loading && employees.length > 0 && (
            <TablePagination
              component="div"
              count={employees.length}
              page={page}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(event) => {
                setRowsPerPage(Number(event.target.value));
                setPage(0);
              }}
              rowsPerPageOptions={[10, 20, 50]}
            />
          )}
        </CardContent>
      </Card>

      <EmployeeFormDialog
        open={dialogOpen}
        employee={editingEmployee}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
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
