import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  ssr: { external: ['node:sqlite'] },
  test: {
    globals: true,
    server: { deps: { external: ['node:sqlite'] } },
    environment: 'node',
    setupFiles: ['server/src/test/setup.ts'],
    include: ['server/src/**/*.test.ts', 'client/src/**/*.test.tsx', 'e2e/**/*.test.ts'],
    pool: 'forks',
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
