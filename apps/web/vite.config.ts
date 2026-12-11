/**
 * Two builds from one config (package.json "build"):
 * - client (`vite build`): apps/web/index.html -> dist/public, plus approved assets only.
 * - server (`vite build --ssr`): apps/web/server/{main,migrate}.ts -> dist/{main,migrate}.js,
 *   with the SQL migrations and the asset catalog copied next to them.
 * Node packages stay external in the server build; the runtime image installs them.
 * Dev and preview servers bind 127.0.0.1 (NFR6).
 */
import { cp, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { approvedAssetsPlugin } from './build/copy-approved-assets';

const fromRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

const repoRoot = fromRoot('');
const distDir = fromRoot('dist');
const publicDir = fromRoot('dist/public');
const catalogPath = fromRoot('assets/asset-catalog.json');
const migrationsDir = fromRoot('units/u1-first-slice/server/db/migrations');

function serverFilesPlugin(): Plugin {
  return {
    name: 'ourday-server-files',
    apply: 'build',
    async closeBundle() {
      await mkdir(distDir, { recursive: true });
      await cp(migrationsDir, `${distDir}/migrations`, { recursive: true });
      await cp(catalogPath, `${distDir}/asset-catalog.json`);
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // Approved assets are copied by the build step below, never served wholesale.
  publicDir: false,
  resolve: {
    alias: { '@contracts': fromRoot('shared/contracts') },
  },
  server: { host: '127.0.0.1', strictPort: true },
  preview: { host: '127.0.0.1', strictPort: true },
  build: isSsrBuild
    ? {
        ssr: true,
        outDir: distDir,
        emptyOutDir: false,
        target: 'node22',
        rolldownOptions: {
          input: {
            main: fileURLToPath(new URL('./server/main.ts', import.meta.url)),
            migrate: fileURLToPath(new URL('./server/migrate.ts', import.meta.url)),
          },
          output: {
            format: 'esm',
            entryFileNames: '[name].js',
            chunkFileNames: 'chunks/[name]-[hash].js',
          },
        },
      }
    : {
        outDir: publicDir,
        emptyOutDir: true,
        target: 'es2022',
        sourcemap: false,
      },
  plugins: isSsrBuild
    ? [serverFilesPlugin()]
    : [
        approvedAssetsPlugin({
          catalogPath,
          sourceRoot: repoRoot,
          outDir: publicDir,
          contractsDir: fromRoot('shared/contracts'),
          copyModulePath: fromRoot('units/u1-first-slice/server/assets/approved-asset-files.ts'),
        }),
      ],
}));
