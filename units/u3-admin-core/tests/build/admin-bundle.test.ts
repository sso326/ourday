// The guest bundle never carries admin code; the admin bundle never carries server code or secret names
// (BR5.5, project.md Forbidden: no server secrets in browser bundles).
// Walks the static import graph from each page entry, type imports included (stricter than the build).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const fromRoot = (path: string) => resolve(repoRoot, path);
const IMPORT_PATTERN =
  /(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
const SECRET_NAMES = [
  'DATABASE_URL',
  'CLIENT_IP_HASH_SECRET',
  'process.env',
  'SERVICE_ROLE',
  'service_role',
];
/** Other Units' files the admin entry may reach: the C5 tabs it composes (U4 messages, U5 photos). */
const COMPOSED_ADMIN_TAB_FILES = [
  /^units\/u4-flowers-messages\/client\/admin\/[^/]+$/,
  /^units\/u4-flowers-messages\/client\/copy\.ts$/,
  /^units\/u5-photos\/client\/admin\/[^/]+$/,
  /^units\/u5-photos\/client\/copy\.ts$/,
  // U6 mode tab: its folder, its copy and timers, and the pure mode tab rules it counts with.
  /^units\/u6-festival\/client\/admin\/[^/]+$/,
  /^units\/u6-festival\/client\/(copy|timers)\.ts$/,
  /^units\/u6-festival\/domain\/(festival-limits|mode-tab-state|readiness)\.ts$/,
  // U7 기록 보관 tab: its folder and the status types it reads (type imports only).
  /^units\/u7-memory-garden\/client\/admin\/[^/]+$/,
  /^units\/u7-memory-garden\/domain\/(bulk-deletion-status|retention-window)\.ts$/,
];

function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith('@contracts/'))
    base = fromRoot(`shared/contracts/${specifier.slice('@contracts/'.length)}`);
  else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier);
  else return null; // a package (react, zod, ...)
  for (const ext of EXTENSIONS) {
    const candidate = `${base}${ext}`;
    if (existsSync(candidate) && !candidate.endsWith('/') && /\.(tsx?|css)$/.test(candidate))
      return candidate;
  }
  throw new Error(`cannot resolve ${specifier} from ${relative(repoRoot, from)}`);
}

/** Every repository file reachable from the entry, as repo-relative paths with forward slashes. */
function importGraph(entry: string): Map<string, string> {
  const seen = new Map<string, string>();
  const queue = [fromRoot(entry)];
  while (queue.length > 0) {
    const file = queue.pop();
    if (file === undefined) break;
    const key = relative(repoRoot, file).split('\\').join('/');
    if (seen.has(key)) continue;
    const text = readFileSync(file, 'utf8');
    seen.set(key, text);
    if (file.endsWith('.css')) continue;
    for (const match of text.matchAll(IMPORT_PATTERN)) {
      const specifier = match[1] ?? match[2] ?? match[3];
      if (!specifier) continue;
      const target = resolveImport(file, specifier);
      if (target) queue.push(target);
    }
  }
  return seen;
}

describe('admin and guest bundles stay apart', () => {
  const guest = importGraph('apps/web/client/main.tsx');
  const admin = importGraph('apps/web/admin/main.tsx');

  it('the guest entry reaches U1 client code but nothing of U3', () => {
    expect([...guest.keys()].some((f) => f.startsWith('units/u1-first-slice/client/'))).toBe(true);
    expect([...guest.keys()].filter((f) => f.startsWith('units/u3-admin-core/'))).toEqual([]);
  });

  it('the admin entry reaches the U3 console but no server code and no other Unit beyond its composed tabs', () => {
    const files = [...admin.keys()];
    expect(files).toContain('units/u3-admin-core/client/AdminApp.tsx');
    expect(files).toContain('units/u3-admin-core/client/guests/GuestRecordsTab.tsx');
    expect(files.filter((f) => /(^|\/)server\//.test(f))).toEqual([]);
    // apps/web/admin/main.tsx composes other Units' C5 tabs. Only their admin tab folder (and the
    // U4 copy strings that tab shows) may be reached; nothing else of another Unit.
    expect(
      files.filter(
        (f) =>
          f.startsWith('units/') &&
          !f.startsWith('units/u3-admin-core/') &&
          !COMPOSED_ADMIN_TAB_FILES.some((allowed) => allowed.test(f)),
      ),
    ).toEqual([]);
    expect(files).toContain('units/u4-flowers-messages/client/admin/messages-tab.ts');
  });

  it('no file the admin entry reaches names a server secret', () => {
    const offending = [...admin.entries()]
      .filter(([, text]) => SECRET_NAMES.some((name) => text.includes(name)))
      .map(([file]) => file);
    expect(offending).toEqual([]);
  });

  it('the admin page has its own root and no guest boot data', () => {
    const html = readFileSync(fromRoot('apps/web/admin.html'), 'utf8');
    expect(html).toContain('id="admin-root"');
    expect(html).toContain('./admin/main.tsx');
    expect(html).not.toContain('ourday-boot');
    expect(html).not.toContain('client/main.tsx');
  });
});
