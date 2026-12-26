import { defineConfig } from "vite";

export default defineConfig({
  clearScreen: false, // keeps Rust's errors on screen
  // Tauri expects this port. WGL uses 1420, so both can run at once.
  server: { port: 1430, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
});
