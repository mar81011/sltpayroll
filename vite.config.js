import { defineConfig } from "vite";

// Fixed port avoids clashing with other Vite apps on :5173.
// host: true listens on all interfaces so both http://127.0.0.1:5188 and http://localhost:5188 work
// (on Windows, "localhost" often maps to IPv6 ::1; 127.0.0.1-only binds break that).
export default defineConfig({
  server: {
    port: 5188,
    strictPort: false,
    host: true,
  },
});
