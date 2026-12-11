// ESLint flat config for OUR DAY.
// - TypeScript rules from typescript-eslint.
// - `any` is an error; when it is truly needed, disable the rule on that line
//   with a reason: `// eslint-disable-next-line @typescript-eslint/no-explicit-any -- <reason>`.
// - A Unit folder may not import another Unit folder (or apps/). Units talk to
//   each other only through shared/contracts (team.md Way of Working).
import { readdirSync } from 'node:fs';
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const unitNames = readdirSync(new URL('./units/', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const unitBoundaryConfigs = unitNames.map((unit) => ({
  files: [`units/${unit}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          ...unitNames
            .filter((other) => other !== unit)
            .map((other) => ({
              group: [`**/units/${other}/**`, `**/${other}/**`, `**/${other}`],
              message: 'Units must not import another Unit folder. Go through shared/contracts.',
            })),
          {
            group: ['**/apps/**'],
            message: 'Units must not import apps/. apps/ composes Units, not the other way round.',
          },
        ],
      },
    ],
  },
}));

export default defineConfig(
  globalIgnores([
    'dist/**',
    'node_modules/**',
    '_workspace/**',
    '.claude/**',
    '.impeccable/**',
    'aidlc/**',
    'assets/**',
    'docs/**',
    'packages/**',
    'scripts/**',
    'tests/**',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    files: ['eslint.config.js'],
    languageOptions: { globals: { URL: 'readonly' } },
  },
  ...unitBoundaryConfigs,
);
