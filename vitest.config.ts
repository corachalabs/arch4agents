import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    fileParallelism: false,
    // Offline pnpm installs and the CALM CLI run in child processes.
    testTimeout: 90_000,
  },
});
