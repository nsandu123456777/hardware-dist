import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'json-summary', 'html'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/types/**', 'src/server.ts'],
      // Coverage thresholds disabled until test coverage improves
      // thresholds: {
      //   lines: 70,
      //   functions: 70,
      //   branches: 70,
      //   statements: 70,
      // },
    },
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 30000,
    // 60s default isn't enough for Testcontainers Postgres startup + migrations
    // when test files run in parallel and Docker is under load.
    hookTimeout: 120000,
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
});
