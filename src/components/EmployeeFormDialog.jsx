import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material";

const defaultState = {
  id: undefined,
  full_name: "",
  role: "",
  daily_rate: "",
};

export default function EmployeeFormDialog({ open, employee, onClose, onSave }) {
  const [form, setForm] = useState(defaultState);

  useEffect(() => {
    if (employee) {
      setForm({
        id: employee.id,
        full_name: employee.full_name ?? "",
        role: employee.role ?? "",
        daily_rate: employee.daily_rate ?? "",
      });
      return;
    }
    setForm(defaultState);
  }, [employee, open]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    await onSave({
      ...form,
      daily_rate: Number(form.daily_rate),
    });
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{employee ? "Edit Employee" : "Add Employee"}</DialogTitle>
      <DialogContent>
        <Stack
          component="form"
          spacing={2}
          sx={{ mt: 1 }}
          onSubmit={handleSubmit}
          id="employee-form"
        >
          <TextField
            label="Full Name"
            value={form.full_name}
            onChange={(e) => setForm((v) => ({ ...v, full_name: e.target.value }))}
            required
          />
          <TextField
            label="Role"
            value={form.role}
            onChange={(e) => setForm((v) => ({ ...v, role: e.target.value }))}
          />
          <TextField
            label="Default Daily Rate"
            type="number"
            value={form.daily_rate}
            onChange={(e) => setForm((v) => ({ ...v, daily_rate: e.target.value }))}
            inputProps={{ min: 0, step: "0.01" }}
            required
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" form="employee-form" variant="contained">
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
