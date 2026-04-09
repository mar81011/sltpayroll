import { useEffect, useMemo, useRef, useState } from "react";
import {
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import { formatDeductionDisplayName } from "../lib/payrollCalculator";

const defaultForm = {
  employee_id: "",
  gross_pay: 0,
  note: "",
  manual_adjustment: 0,
  deductions: [],
};

export default function PayrollEntryDialog({
  open,
  dateLabel,
  employees,
  deductionTypes,
  initialEntry,
  onCreateDeductionType,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(defaultForm);
  const [newDeductionName, setNewDeductionName] = useState("");
  const amountInputRefs = useRef([]);

  useEffect(() => {
    if (!open) return;

    if (initialEntry) {
      setForm({
        employee_id: initialEntry.employee_id ?? "",
        gross_pay: Number(initialEntry.gross_pay ?? 0),
        note: initialEntry.note ?? "",
        manual_adjustment: Number(initialEntry.manual_adjustment ?? 0),
        deductions: (initialEntry.employee_deductions ?? []).map((item) => ({
          deduction_type_id: item.deduction_type_id,
          amount: Number(item.amount ?? 0),
        })),
      });
    } else {
      setForm(defaultForm);
    }
    setNewDeductionName("");
  }, [open, initialEntry]);

  const employeeOptions = useMemo(
    () =>
      employees.map((employee) => ({
        label: employee.full_name,
        id: employee.id,
      })),
    [employees],
  );

  const handleAddDeduction = () => {
    setForm((prev) => ({
      ...prev,
      deductions: [...prev.deductions, { deduction_type_id: "", amount: 0 }],
    }));
  };

  const handleCreateDeductionType = async () => {
    const created = await onCreateDeductionType(newDeductionName);
    setNewDeductionName("");
    if (created?.id) {
      setForm((prev) => ({
        ...prev,
        deductions: [
          ...prev.deductions,
          { deduction_type_id: created.id, amount: 0 },
        ],
      }));
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    await onSave(form);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>
        {initialEntry ? "Edit Payroll Entry" : "Add Payroll Entry"} ({dateLabel})
      </DialogTitle>
      <DialogContent>
        <Stack
          component="form"
          id="payroll-entry-form"
          spacing={2}
          sx={{ mt: 1 }}
          onSubmit={submit}
        >
          <Autocomplete
            options={employeeOptions}
            value={employeeOptions.find((item) => item.id === form.employee_id) ?? null}
            onChange={(_, option) => {
              const selectedEmployee = employees.find((item) => item.id === option?.id);
              setForm((prev) => ({
                ...prev,
                employee_id: option?.id ?? "",
                gross_pay: selectedEmployee?.daily_rate ?? prev.gross_pay,
              }));
            }}
            renderInput={(params) => (
              <TextField {...params} label="Employee" required />
            )}
          />

          <TextField
            label="Daily Pay"
            type="number"
            value={form.gross_pay}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                gross_pay: e.target.value,
              }))
            }
            inputProps={{ min: 0, step: "0.01" }}
            required
          />

          <TextField
            label="Manual Adjustment (+/-)"
            type="number"
            value={form.manual_adjustment}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                manual_adjustment: e.target.value,
              }))
            }
          />

          <TextField
            label="Note"
            value={form.note}
            onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
          />

          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="subtitle2">Deductions</Typography>
            <Button variant="outlined" size="small" onClick={handleAddDeduction}>
              Add Row
            </Button>
          </Stack>

          {form.deductions.map((deduction, index) => (
            <Stack key={index} direction="row" spacing={1} alignItems="center">
              <Autocomplete
                sx={{ flex: 1 }}
                options={deductionTypes}
                getOptionLabel={(option) =>
                  option?.name ? formatDeductionDisplayName(option.name) : ""
                }
                value={
                  deductionTypes.find((item) => item.id === deduction.deduction_type_id) ??
                  null
                }
                onChange={(_, option) =>
                  setForm((prev) => ({
                    ...prev,
                    deductions: prev.deductions.map((row, rowIndex) =>
                      rowIndex === index
                        ? { ...row, deduction_type_id: option?.id ?? "" }
                        : row,
                    ),
                  }))
                }
                renderInput={(params) => (
                  <TextField {...params} label="Deduction Type" />
                )}
              />
              <TextField
                sx={{ width: 170 }}
                label="Amount"
                type="number"
                inputRef={(node) => {
                  amountInputRefs.current[index] = node;
                }}
                value={deduction.amount}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    deductions: prev.deductions.map((row, rowIndex) =>
                      rowIndex === index ? { ...row, amount: e.target.value } : row,
                    ),
                  }))
                }
              />
              <Tooltip title="Edit deduction directly in fields">
                <IconButton
                  size="small"
                  color="primary"
                  onClick={() => amountInputRefs.current[index]?.focus()}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Delete deduction row">
                <IconButton
                  size="small"
                  color="error"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      deductions: prev.deductions.filter((_, rowIndex) => rowIndex !== index),
                    }))
                  }
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          ))}

          <Box sx={{ border: "1px dashed", borderColor: "divider", p: 1.5, borderRadius: 1 }}>
            <Stack direction="row" spacing={1}>
              <TextField
                fullWidth
                size="small"
                label="Create New Deduction Type"
                value={newDeductionName}
                onChange={(e) => setNewDeductionName(e.target.value)}
              />
              <Button
                variant="contained"
                onClick={handleCreateDeductionType}
                disabled={!newDeductionName.trim()}
              >
                Create
              </Button>
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" form="payroll-entry-form" variant="contained">
          {initialEntry ? "Update Entry" : "Save Entry"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
