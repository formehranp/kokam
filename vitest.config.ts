import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: [
        "src/lib/**/*.ts",
        "src/server/redis/**/*.ts",
        "src/server/adapters/sms/**/*.ts",
        "src/server/modules/**/*.ts",
        "src/worker/processors/**/*.ts",
      ],
      exclude: ["src/**/*.test.ts", "src/lib/env.ts"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
