import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/{unit,integration}/**/*.test.{ts,tsx}"],
    clearMocks: true,
    restoreMocks: true,
  },
});
