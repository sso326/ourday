/**
 * Build step (FR13.1): after the client bundle is written, copy only the asset
 * files the catalog marks `status: approved` into `dist/public/assets/`.
 * Unapproved or unlisted files never reach the deployed bundle. A bad catalog,
 * a path outside `assets/`, or a missing approved file fails the build.
 *
 * The copy rules live in U1 (server/assets/approved-asset-files.ts). They are
 * loaded through Vite's module runner at build time because the config file
 * itself is bundled without the `@contracts` alias.
 */
import { readFile } from 'node:fs/promises';
import { runnerImport, type Plugin } from 'vite';
import type * as AssetFiles from '../../../units/u1-first-slice/server/assets/approved-asset-files';

export interface ApprovedAssetsOptions {
  /** assets/asset-catalog.json */
  readonly catalogPath: string;
  /** Repository root; catalog paths are relative to it. */
  readonly sourceRoot: string;
  /** dist/public */
  readonly outDir: string;
  /** shared/contracts, for the `@contracts` alias. */
  readonly contractsDir: string;
  /** units/u1-first-slice/server/assets/approved-asset-files.ts */
  readonly copyModulePath: string;
}

export function approvedAssetsPlugin(options: ApprovedAssetsOptions): Plugin {
  return {
    name: 'ourday-approved-assets',
    apply: 'build',
    async closeBundle() {
      let json: unknown;
      try {
        json = JSON.parse(await readFile(options.catalogPath, 'utf8'));
      } catch {
        throw new Error(`cannot read the asset catalog at ${options.catalogPath}`);
      }
      const { module } = await runnerImport<typeof AssetFiles>(options.copyModulePath, {
        configFile: false,
        root: options.sourceRoot,
        logLevel: 'warn',
        resolve: { alias: { '@contracts': options.contractsDir } },
      });
      const result = await module.copyApprovedAssets(json, options.sourceRoot, options.outDir);
      if (!result.ok) throw new Error(`approved asset copy failed: ${result.error.code} ${result.error.message}`);
      this.info(`copied ${result.value.copied.length} approved assets; skipped ${result.value.skipped.length} unapproved`);
    },
  };
}
