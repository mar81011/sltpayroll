import {
  Card,
  CardContent,
  Grid,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

function MoneyCard({ title, value, color = "text.primary", helper }) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack direction="row" alignItems="center" spacing={0.5}>
          <Typography variant="body2" color="text.secondary">
            {title}
          </Typography>
          {helper}
        </Stack>
        <Typography variant="h5" sx={{ color, mt: 1 }}>
          PHP {value.toFixed(2)}
        </Typography>
      </CardContent>
    </Card>
  );
}

export default function PayrollSummaryCards({
  summary,
  deductionBreakdown,
  incentiveBreakdown = [],
  viewMode = "weekly",
}) {
  const grossTitle =
    viewMode === "monthly" ? "Monthly gross total" : "Weekly gross total";
  const netTitle = viewMode === "monthly" ? "Monthly net payroll" : "Weekly net payroll";
  const deductionTooltipContent = deductionBreakdown.length ? (
    <Stack spacing={0.25}>
      {deductionBreakdown.map((item) => (
        <Typography key={item.name} variant="caption">
          {item.name}: PHP {item.amount.toFixed(2)}
        </Typography>
      ))}
    </Stack>
  ) : (
    <Typography variant="caption">No deductions in this period.</Typography>
  );

  const incentiveTooltipContent = incentiveBreakdown.length ? (
    <Stack spacing={0.25}>
      {incentiveBreakdown.map((item) => (
        <Typography key={item.name} variant="caption">
          {item.name}: PHP {item.amount.toFixed(2)}
        </Typography>
      ))}
    </Stack>
  ) : (
    <Typography variant="caption">No incentives in this period.</Typography>
  );

  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, sm: 6, md: 4 }}>
        <MoneyCard title={grossTitle} value={summary.totalGrossPay} />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4 }}>
        <MoneyCard title="Manual Adjustments" value={summary.totalAdjustments} />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4 }}>
        <MoneyCard
          title="Deductions"
          value={summary.totalDeductions}
          color="error.main"
          helper={
            <Tooltip
              title={deductionTooltipContent}
              arrow
              placement="top"
              enterTouchDelay={0}
              leaveTouchDelay={2500}
            >
              <IconButton size="small" sx={{ p: 0.25 }}>
                <InfoOutlinedIcon fontSize="inherit" />
              </IconButton>
            </Tooltip>
          }
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6 }}>
        <MoneyCard
          title="Incentives"
          value={summary.totalIncentives ?? 0}
          color="success.dark"
          helper={
            <Tooltip
              title={incentiveTooltipContent}
              arrow
              placement="top"
              enterTouchDelay={0}
              leaveTouchDelay={2500}
            >
              <IconButton size="small" sx={{ p: 0.25 }}>
                <InfoOutlinedIcon fontSize="inherit" />
              </IconButton>
            </Tooltip>
          }
        />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 6 }}>
        <MoneyCard title={netTitle} value={summary.totalNet} color="success.main" />
      </Grid>
    </Grid>
  );
}
