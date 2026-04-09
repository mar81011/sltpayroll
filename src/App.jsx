import { useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import {
  AppBar,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  CssBaseline,
  Divider,
  Drawer,
  IconButton,
  ListItem,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  ThemeProvider,
  Toolbar,
  Typography,
  createTheme,
  useMediaQuery,
} from "@mui/material";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import PeopleRoundedIcon from "@mui/icons-material/PeopleRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import CardGiftcardRoundedIcon from "@mui/icons-material/CardGiftcardRounded";
import ViewWeekRoundedIcon from "@mui/icons-material/ViewWeekRounded";
import DashboardPage from "./pages/DashboardPage";
import EmployeesPage from "./pages/EmployeesPage";
import WeekPayDetailsPage from "./pages/WeekPayDetailsPage";
import WeekIncentivesPage from "./pages/WeekIncentivesPage";
import WeeklyRosterPage from "./pages/WeeklyRosterPage";

const drawerWidth = 240;
const accessStorageKey = "slt-payroll-access-ok";

const navItems = [
  { label: "Dashboard", path: "/dashboard", icon: <DashboardRoundedIcon /> },
  { label: "Employees", path: "/employees", icon: <PeopleRoundedIcon /> },
  { label: "Week roster", path: "/roster", icon: <ViewWeekRoundedIcon /> },
  { label: "Pay & deductions", path: "/pay-details", icon: <ReceiptLongRoundedIcon /> },
  { label: "Incentives", path: "/incentives", icon: <CardGiftcardRoundedIcon /> },
];

export default function App() {
  const location = useLocation();
  const [colorMode, setColorMode] = useState("light");
  const [refreshKey, setRefreshKey] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accessInput, setAccessInput] = useState("");
  const [accessError, setAccessError] = useState("");
  const requiredAccessCode = (import.meta.env.VITE_APP_ACCESS_CODE ?? "").trim();
  const [hasAccess, setHasAccess] = useState(() => {
    if (!requiredAccessCode) return true;
    return sessionStorage.getItem(accessStorageKey) === "true";
  });
  const isMobile = useMediaQuery("(max-width:900px)");

  const activeRoute = useMemo(() => {
    const matched = navItems.find((item) => location.pathname.startsWith(item.path));
    return matched?.path ?? "/dashboard";
  }, [location.pathname]);

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: colorMode,
          primary: {
            main: colorMode === "light" ? "#0d47a1" : "#64b5f6",
          },
          secondary: {
            main: colorMode === "light" ? "#00897b" : "#4dd0e1",
          },
          background: {
            default: colorMode === "light" ? "#f3f6fb" : "#0b1220",
            paper: colorMode === "light" ? "#ffffff" : "#111827",
          },
        },
      }),
    [colorMode],
  );

  const unlockApp = () => {
    if (!requiredAccessCode || accessInput === requiredAccessCode) {
      sessionStorage.setItem(accessStorageKey, "true");
      setHasAccess(true);
      setAccessError("");
      return;
    }
    setAccessError("Wrong passcode. Please try again.");
  };

  const navList = (
    <List>
      {navItems.map((item) => (
        <ListItem key={item.path} disablePadding>
          <ListItemButton
            component={Link}
            to={item.path}
            selected={activeRoute === item.path}
            onClick={() => {
              if (isMobile) setMobileOpen(false);
            }}
            sx={{
              mx: 1,
              my: 0.5,
              borderRadius: 1,
              color: "text.primary",
              "& .MuiListItemIcon-root": {
                color: colorMode === "light" ? "#0d47a1" : "#90caf9",
                minWidth: 36,
              },
              "&:hover": {
                backgroundColor:
                  colorMode === "light"
                    ? "rgba(13, 71, 161, 0.10)"
                    : "rgba(100, 181, 246, 0.16)",
              },
              "&.Mui-selected": {
                backgroundColor:
                  colorMode === "light"
                    ? "rgba(13, 71, 161, 0.18)"
                    : "rgba(100, 181, 246, 0.24)",
                boxShadow:
                  colorMode === "light"
                    ? "0 2px 8px rgba(13, 71, 161, 0.18)"
                    : "0 2px 8px rgba(100, 181, 246, 0.2)",
              },
            }}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        </ListItem>
      ))}
    </List>
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {!hasAccess ? (
        <Box
          sx={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            p: 2,
            bgcolor: "background.default",
          }}
        >
          <Card sx={{ width: "100%", maxWidth: 420 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                SLT Payroll Access
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Enter passcode to open the app.
              </Typography>
              <TextField
                fullWidth
                type="password"
                label="Passcode"
                value={accessInput}
                onChange={(event) => setAccessInput(event.target.value)}
                error={Boolean(accessError)}
                helperText={accessError || " "}
                onKeyDown={(event) => {
                  if (event.key === "Enter") unlockApp();
                }}
              />
              <Button fullWidth variant="contained" onClick={unlockApp}>
                Unlock
              </Button>
            </CardContent>
          </Card>
        </Box>
      ) : (
      <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
        <AppBar
          position="fixed"
          color="primary"
          elevation={1}
          sx={{
            zIndex: (muiTheme) => muiTheme.zIndex.drawer + 1,
            background:
              colorMode === "light"
                ? "linear-gradient(90deg, #0d47a1 0%, #1976d2 100%)"
                : "linear-gradient(90deg, #0f172a 0%, #1e3a8a 100%)",
            "@media print": { display: "none" },
          }}
        >
          <Toolbar>
            {isMobile && (
              <IconButton
                color="inherit"
                edge="start"
                onClick={() => setMobileOpen(true)}
                sx={{ mr: 1 }}
              >
                <MenuRoundedIcon />
              </IconButton>
            )}
            <Typography variant="h6" sx={{ flexGrow: 1 }}>
              SLT Payroll
            </Typography>
            <IconButton
              color="inherit"
              onClick={() =>
                setColorMode((mode) => (mode === "light" ? "dark" : "light"))
              }
              sx={{
                bgcolor: "rgba(255,255,255,0.15)",
                "&:hover": { bgcolor: "rgba(255,255,255,0.24)" },
              }}
            >
              {colorMode === "light" ? <DarkModeRoundedIcon /> : <LightModeRoundedIcon />}
            </IconButton>
          </Toolbar>
        </AppBar>

        <Drawer
          variant={isMobile ? "temporary" : "permanent"}
          open={isMobile ? mobileOpen : true}
          onClose={() => setMobileOpen(false)}
          sx={{
            "@media print": { display: "none" },
            width: drawerWidth,
            flexShrink: 0,
            "& .MuiDrawer-paper": {
              width: drawerWidth,
              boxSizing: "border-box",
              background:
                colorMode === "light"
                  ? "linear-gradient(180deg, #e8f1ff 0%, #d5e7ff 100%)"
                  : "linear-gradient(180deg, #0b1120 0%, #172033 100%)",
              borderRight: "1px solid",
              borderColor: "divider",
            },
          }}
        >
          <Toolbar />
          <Divider />
          {navList}
        </Drawer>

        <Box
          component="main"
          sx={{
            flexGrow: 1,
            p: { xs: 2, md: 3 },
            "@media print": { p: 0 },
          }}
        >
          <Toolbar sx={{ "@media print": { display: "none" } }} />
          <Container maxWidth="xl">
            <Routes>
              <Route
                path="/dashboard"
                element={<DashboardPage refreshKey={refreshKey} />}
              />
              <Route
                path="/employees"
                element={
                  <EmployeesPage onDataChanged={() => setRefreshKey((k) => k + 1)} />
                }
              />
              <Route
                path="/roster"
                element={
                  <WeeklyRosterPage onDataChanged={() => setRefreshKey((k) => k + 1)} />
                }
              />
              <Route
                path="/pay-details"
                element={
                  <WeekPayDetailsPage onDataChanged={() => setRefreshKey((k) => k + 1)} />
                }
              />
              <Route
                path="/incentives"
                element={
                  <WeekIncentivesPage onDataChanged={() => setRefreshKey((k) => k + 1)} />
                }
              />
              <Route path="/calendar" element={<Navigate to="/pay-details" replace />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Container>
        </Box>
      </Box>
      )}
    </ThemeProvider>
  );
}
