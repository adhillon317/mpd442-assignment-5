import { defineConfig } from 'vitest/config';
import path from 'node:path';

// Live runs against the real agents. Only used by `npm run golden` (needs .env.local from `vercel env pull`).
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: { environment: 'node', include: ['tests/golden/**/*.test.ts'], testTimeout: 280_000, hookTimeout: 60_000 },
});
