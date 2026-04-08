import { Box, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";

/**
 * Single-employee payslip for browser print (hidden on screen until print).
 */
export default function PayslipPrintBlock({
  employeeName,
  periodLabel,
  viewModeLabel,
  printedAt,
  grossPay,
  adjustments,
  deductions,
  netPay,
  employeeDeductions,
}) {
  return (
    <Box sx={{ p: 3, color: "#111", bgcolor: "#fff" }}>
      <Typography variant="h5" component="h1" gutterBottom>
        SLT Payroll — Payslip
      </Typography>
      <Typography variant="body1" gutterBottom>
        <strong>Employee:</strong> {employeeName}
      </Typography>
      <Typography variant="body2" gutterBottom>
        <strong>Period ({viewModeLabel}):</strong> {periodLabel}
      </Typography>
      <Typography variant="caption" display="block" sx={{ mb: 2 }}>
        Printed: {printedAt}
      </Typography>
      <Typography variant="caption" display="block" sx={{ mb: 2, maxWidth: 640 }}>
        Gross includes Mon–Sat at daily rate when no payroll row exists, unless marked absent on the roster. Sunday
        is unpaid unless a row exists. Deductions below are from saved entries only.
      </Typography>

      <Table size="small" sx={{ minWidth: 480, mb: 2 }}>
        <TableHead>
          <TableRow>
            <TableCell>Gross pay</TableCell>
            <TableCell align="right">Adjustments</TableCell>
            <TableCell align="right">Deductions</TableCell>
            <TableCell align="right">Net pay</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell>PHP {grossPay.toFixed(2)}</TableCell>
            <TableCell align="right">PHP {adjustments.toFixed(2)}</TableCell>
            <TableCell align="right">PHP {deductions.toFixed(2)}</TableCell>
            <TableCell align="right" sx={{ fontWeight: 700 }}>
              PHP {netPay.toFixed(2)}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      {employeeDeductions?.length ? (
        <>
          <Typography variant="subtitle2" gutterBottom>
            Deduction detail
          </Typography>
          <Table size="small" sx={{ minWidth: 360 }}>
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {employeeDeductions.map((row) => (
                <TableRow key={row.name}>
                  <TableCell>{row.name}</TableCell>
                  <TableCell align="right">PHP {row.amount.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      ) : null}
    </Box>
  );
}
