import { Box, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";

function PayslipMini({
  employeeName,
  periodLabel,
  viewModeLabel,
  printedAt,
  grossPay,
  incentives,
  deductions,
  netPay,
  employeeDeductions,
  employeeIncentives,
}) {
  const cellSx = { py: 0.05, px: 0.3, fontSize: "0.52rem", borderColor: "divider" };

  return (
    <Box
      sx={{
        color: "#111",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "#fff",
      }}
    >
      <Typography variant="caption" sx={{ fontWeight: 700, fontSize: "0.58rem", lineHeight: 1.15 }}>
        SLT Payroll — Payslip
      </Typography>
      <Typography variant="caption" display="block" sx={{ fontSize: "0.55rem", lineHeight: 1.15, mt: 0.05 }}>
        {employeeName}
      </Typography>
      <Typography variant="caption" display="block" color="text.secondary" sx={{ fontSize: "0.48rem" }}>
        {viewModeLabel}: {periodLabel}
      </Typography>
      <Typography
        variant="caption"
        display="block"
        color="text.secondary"
        sx={{ fontSize: "0.45rem", mb: 0.1 }}
      >
        {printedAt}
      </Typography>
      <Typography variant="caption" display="block" sx={{ fontSize: "0.42rem", mb: 0.08 }}>
        Amounts in PHP
      </Typography>

      <Table
        size="small"
        sx={{
          mb: 0.1,
          "& .MuiTableCell-root": { ...cellSx, whiteSpace: "normal", lineHeight: 1.15, verticalAlign: "bottom" },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell>Gross pay</TableCell>
            <TableCell align="right">Incentives</TableCell>
            <TableCell align="right">Deductions</TableCell>
            <TableCell align="right">Net pay</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell>{grossPay.toFixed(2)}</TableCell>
            <TableCell align="right">{incentives.toFixed(2)}</TableCell>
            <TableCell align="right">{deductions.toFixed(2)}</TableCell>
            <TableCell align="right" sx={{ fontWeight: 700 }}>
              {netPay.toFixed(2)}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>

      {employeeIncentives?.length ? (
        <Box sx={{ mb: 0.1, flexShrink: 0 }}>
          <Typography variant="caption" sx={{ fontSize: "0.48rem", fontWeight: 600 }}>
            Incentives
          </Typography>
          <Table size="small" sx={{ "& .MuiTableCell-root": { ...cellSx, py: 0 } }}>
            <TableBody>
              {employeeIncentives.map((r) => (
                <TableRow key={r.name}>
                  <TableCell sx={{ maxWidth: 88, overflow: "hidden", textOverflow: "ellipsis" }}>
                    {r.name}
                  </TableCell>
                  <TableCell align="right">{r.amount.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      ) : null}

      {employeeDeductions?.length ? (
        <Box sx={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
          <Typography variant="caption" sx={{ fontSize: "0.48rem", fontWeight: 600 }}>
            Deductions
          </Typography>
          <Table size="small" sx={{ "& .MuiTableCell-root": { ...cellSx, py: 0 } }}>
            <TableBody>
              {employeeDeductions.map((r) => (
                <TableRow key={r.name}>
                  <TableCell sx={{ maxWidth: 88, overflow: "hidden", textOverflow: "ellipsis" }}>
                    {r.name}
                  </TableCell>
                  <TableCell align="right">{r.amount.toFixed(2)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      ) : null}
    </Box>
  );
}

/**
 * Print layout: US letter, 2×4 grid (eight payslips per page). Hidden on screen except when printing.
 */
export default function PayslipPrintGrid({
  periodLabel,
  viewModeLabel,
  printedAt,
  pages,
}) {
  if (!pages?.length) return null;

  return (
    <>
      <style>
        {`
          @media print {
            @page { size: letter portrait; margin: 0.25in; }
          }
        `}
      </style>
      {pages.map((chunk, pageIndex) => (
        <Box
          key={pageIndex}
          sx={{
            width: "100%",
            maxWidth: "8.5in",
            mx: "auto",
            bgcolor: "#fff",
            pageBreakAfter: pageIndex < pages.length - 1 ? "always" : "auto",
            breakAfter: pageIndex < pages.length - 1 ? "page" : "auto",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gridTemplateRows: "repeat(4, 1fr)",
            gap: 0,
            minHeight: "10.5in",
            "@media screen": {
              minHeight: 960,
              outline: "1px solid #ccc",
              mb: 2,
            },
          }}
        >
          {[0, 1, 2, 3, 4, 5, 6, 7].map((slot) => {
            const emp = chunk[slot];
            return (
              <Box
                key={slot}
                sx={{
                  border: "1px dashed #777",
                  p: 0.35,
                  minHeight: 0,
                  overflow: "hidden",
                  boxSizing: "border-box",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {emp ? (
                  <PayslipMini
                    employeeName={emp.employeeName}
                    periodLabel={periodLabel}
                    viewModeLabel={viewModeLabel}
                    printedAt={printedAt}
                    grossPay={emp.grossPay}
                    incentives={emp.incentives}
                    deductions={emp.deductions}
                    netPay={emp.netPay}
                    employeeDeductions={emp.employeeDeductions}
                    employeeIncentives={emp.employeeIncentives}
                  />
                ) : null}
              </Box>
            );
          })}
        </Box>
      ))}
    </>
  );
}
