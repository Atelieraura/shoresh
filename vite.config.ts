/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Project site: https://atelieraura.github.io/shoresh/ (the repository name must be "shoresh")
export default defineConfig({
  plugins: [react()],
  base: "/shoresh/",
  build: { target: "es2022", sourcemap: false },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
