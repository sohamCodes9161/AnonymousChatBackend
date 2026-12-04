import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Sets the env vars src/config/index.js requires BEFORE any test file
    // imports application code (config throws at import time without them).
    setupFiles: ['./tests/helpers/setupEnv.js'],
    include: ['tests/**/*.test.js'],
    // Integration tests boot an in-memory MongoDB replica set; the first run
    // downloads the mongod binary, so give hooks plenty of time.
    hookTimeout: 120_000,
    testTimeout: 30_000,
    // Each integration file spins up its own database — run files one at a time.
    fileParallelism: false,
  },
});
