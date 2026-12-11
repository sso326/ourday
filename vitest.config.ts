import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

// Server, shared-contract and most Unit tests run in Node.
// Only units/*/tests/client/** runs in jsdom (browser behaviour of the guest app).
// No coverage threshold is configured on purpose: team.md Testing Posture sets no
// numeric floor; contracts and domain logic are covered by required tests instead.
const alias = {
  '@contracts': fileURLToPath(new URL('./shared/contracts', import.meta.url)),
};

export default defineConfig({
  resolve: { alias },
  test: {
    testTimeout: 15_000,
    hookTimeout: 30_000,
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['shared/contracts/**/*.test.ts', 'units/*/tests/**/*.test.ts'],
          exclude: [...configDefaults.exclude, 'units/*/tests/client/**'],
        },
      },
      {
        extends: true,
        test: {
          name: 'client',
          environment: 'jsdom',
          include: ['units/*/tests/client/**/*.test.{ts,tsx}'],
        },
      },
    ],
  },
});
