import { useEffect, useMemo, useState } from "react";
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
  Typography,
} from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";

function newLine() {
  return { key: `${Date.now()}-${Math.random()}`, incentive_type_id: "", amount: "" };
}

export default function WeeklyIncentiveDialog({
  open,
  weekLabel,
  employee,
  incentiveTypes,
  existingRows,
  onClose,
  onSave,
  onCreateIncentiveType,
}) {
  const [lines, setLines] = useState([newLine()]);
  const [newTypeName, setNewTypeName] = useState("");

  useEffect(() => {
    if (!open || !employee) return;
    const fromDb = (existingRows ?? []).filter((r) => r.employee_id === employee.id);
    if (fromDb.length) {
      setLines(
        fromDb.map((r) => ({
          key: r.id,
          incentive_type_id: r.incentive_type_id,
          amount: String(r.amount ?? ""),
        })),
      );
    } else {
      setLines([newLine()]);
    }
    setNewTypeName("");
  }, [open, employee, existingRows]);

  const addRow = () => setLines((prev) => [...prev, newLine()]);

  const removeLine = (key) => {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.key !== key)));
  };

  const updateLine = (key, patch) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const hasDuplicateTypes = useMemo(() => {
    const ids = lines.map((l) => l.incentive_type_id).filter(Boolean);
    return new Set(ids).size !== ids.length;
  }, [lines]);

  const submit = async (event) => {
    event.preventDefault();
    if (!employee?.id) return;

    const parsed = lines
      .map((l) => ({
        incentive_type_id: l.incentive_type_id,
        amount: Number(l.amount),
      }))
      .filter((l) => l.incentive_type_id && !Number.isNaN(l.amount) && l.amount > 0);

    const typeIds = parsed.map((l) => l.incentive_type_id);
    if (new Set(typeIds).size !== typeIds.length) {
      return;
    }

    await onSave(employee.id, parsed);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>
        Weekly incentives — {employee?.full_name ?? "Employee"} — {weekLabel}
      </DialogTitle>
      <DialogContent>
        <Stack
          component="form"
          id="weekly-incentive-form"
          spacing={2}
          sx={{ mt: 1 }}
          onSubmit={submit}
        >
          <Typography variant="body2" color="text.secondary">
            Add one row per incentive type for this week (bonuses, etc.). Rows with empty type or zero amount are
            ignored; removed types are cleared from payroll.
          </Typography>

          <Button variant="outlined" size="small" onClick={addRow} sx={{ alignSelf: "flex-start" }}>
            Add row
          </Button>

          {hasDuplicateTypes ? (
            <Typography variant="caption" color="error">
              Each incentive type can only appear once.
            </Typography>
          ) : null}

          {lines.map((line) => (
            <Stack key={line.key} direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }}>
              <Autocomplete
                sx={{ flex: 1, minWidth: 200 }}
                options={incentiveTypes}
                getOptionLabel={(o) => o?.name ?? ""}
                value={incentiveTypes.find((t) => t.id === line.incentive_type_id) ?? null}
                onChange={(_, option) =>
                  updateLine(line.key, { incentive_type_id: option?.id ?? "" })
                }
                renderInput={(params) => <TextField {...params} label="Incentive type" />}
              />
              <TextField
                sx={{ width: { xs: "100%", sm: 160 } }}
                label="Amount (PHP)"
                type="number"
                value={line.amount}
                onChange={(e) => updateLine(line.key, { amount: e.target.value })}
                inputProps={{ min: 0, step: "0.01" }}
              />
              <IconButton
                aria-label="Remove row"
                onClick={() => removeLine(line.key)}
                color="error"
                disabled={lines.length <= 1}
              >
                <DeleteOutlineRoundedIcon />
              </IconButton>
            </Stack>
          ))}

          <Box sx={{ border: "1px dashed", borderColor: "divider", p: 1.5, borderRadius: 1 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <TextField
                fullWidth
                size="small"
                label="New incentive type name"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
              />
              <Button
                variant="outlined"
                disabled={!newTypeName.trim()}
                onClick={async () => {
                  const created = await onCreateIncentiveType(newTypeName);
                  if (created?.id) {
                    setNewTypeName("");
                  }
                }}
              >
                Create type
              </Button>
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          type="submit"
          form="weekly-incentive-form"
          variant="contained"
          disabled={hasDuplicateTypes}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
}
