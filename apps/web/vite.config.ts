/**
 * Two builds from one config (package.json "build"):
 * - client (`vite build`): apps/web/index.html, admin.html and venue.html -> dist/public, plus
 *   approved assets only.
 * - server (`vite build --ssr`): apps/web/server/{main,migrate,admin-account}.ts -> dist/*.js,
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
// Every Unit's migration folder, merged into one dist/migrations (file numbers are global).
const migrationDirs = [
  fromRoot('units/u1-first-slice/server/db/migrations'),
  fromRoot('units/u3-admin-core/server/db/migrations'),
  fromRoot('units/u2-guest-entry/server/db/migrations'),
  fromRoot('units/u4-flowers-messages/server/db/migrations'),
  fromRoot('units/u5-photos/server/db/migrations'),
  fromRoot('units/u4-flowers-messages/server/db/flower-style-migrations'),
];

function serverFilesPlugin(): Plugin {
  return {
    name: 'ourday-server-files',
    apply: 'build',
    async closeBundle() {
      await mkdir(distDir, { recursive: true });
      for (const dir of migrationDirs) {
        await cp(dir, `${distDir}/migrations`, { recursive: true });
      }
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
            // U3 admin account command (BR1.7), run on the server machine only.
            'admin-account': fileURLToPath(new URL('./server/admin-account.ts', import.meta.url)),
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
        rolldownOptions: {
          // Three pages, three bundles: the guest app never carries admin code (U3 BR5.5);
          // the venue page (U6) is served only on /admin/venue after the admin check.
          input: {
            index: fileURLToPath(new URL('./index.html', import.meta.url)),
            admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
            venue: fileURLToPath(new URL('./venue.html', import.meta.url)),
          },
        },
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
