// What each page entry reaches (project.md Forbidden: no server code or server secret names in
// browser bundles; code generation plan Step 18): the guest entry carries the U7 guest pieces
// but not the 기록 보관 tab, its admin API paths or U7 server code; the admin entry carries the
// tab and no server code or secret names. The source walk follows the static import graph,
// type imports included (stricter than the build). After `npm run build` the built guest
// files are scanned too; without a build that part is skipped and says so.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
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
  'RECOVERY_HASH_SECRET',
  'AWS_SECRET_ACCESS_KEY',
  'process.env',
  'SERVICE_ROLE',
  'service_role',
];
const ADMIN_ONLY_TEXT = ['/retention/delete-all', "'/retention'", '기록 보관'];

function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith('@contracts/'))
    base = fromRoot(`shared/contracts/${specifier.slice('@contracts/'.length)}`);
  else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier);
  else return null;
  for (const ext of EXTENSIONS) {
    const candidate = `${base}${ext}`;
    if (existsSync(candidate) && /\.(tsx?|css)$/.test(candidate)) return candidate;
  }
  throw new Error(`cannot resolve ${specifier} from ${relative(repoRoot, from)}`);
}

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

const secretsIn = (graph: Map<string, string>) =>
  [...graph.entries()]
    .filter(([, text]) => SECRET_NAMES.some((name) => text.includes(name)))
    .map(([file]) => file);
const serverFiles = (graph: Map<string, string>) =>
  [...graph.keys()].filter((f) => /(^|\/)server\//.test(f));

describe('U7 in the page bundles (source import graph)', () => {
  const guest = importGraph('apps/web/client/main.tsx');
  const admin = importGraph('apps/web/admin/main.tsx');

  it('the guest entry reaches the U7 guest pieces but not the admin tab or U7 server code', () => {
    const files = [...guest.keys()];
    expect(files).toContain('units/u7-memory-garden/client/register-guest-pieces.ts');
    expect(
      files.filter((f) => /^units\/u7-memory-garden\/(client\/admin\/|server\/)/.test(f)),
    ).toEqual([]);
    expect(serverFiles(guest)).toEqual([]);
    expect(secretsIn(guest)).toEqual([]);
    const u7Guest = [...guest.entries()].filter(([f]) => f.startsWith('units/u7-memory-garden/'));
    for (const [file, text] of u7Guest) {
      for (const needle of ADMIN_ONLY_TEXT)
        expect(`${file}: ${text.includes(needle)}`).toBe(`${file}: false`);
    }
  });

  it('the admin entry reaches the 기록 보관 tab, no server code and no secret names', () => {
    expect([...admin.keys()]).toContain('units/u7-memory-garden/client/admin/retention-tab.ts');
    expect(serverFiles(admin)).toEqual([]);
    expect(secretsIn(admin)).toEqual([]);
  });
});

const builtGuestPage = fromRoot('dist/public/index.html');
const built = existsSync(builtGuestPage);

/** Every JS file the built guest page loads, following static imports between chunks. */
function builtGuestFiles(): Map<string, string> {
  const publicDir = fromRoot('dist/public');
  const html = readFileSync(builtGuestPage, 'utf8');
  const queue = [...html.matchAll(/(?:src|href)="\/?([^"]+\.js)"/g)].map((m) =>
    join(publicDir, m[1] ?? ''),
  );
  const seen = new Map<string, string>();
  while (queue.length > 0) {
    const file = queue.pop();
    if (file === undefined || seen.has(file) || !existsSync(file)) continue;
    const text = readFileSync(file, 'utf8');
    seen.set(file, text);
    for (const match of text.matchAll(
      /from\s*["'](\.\/[^"']+\.js)["']|import\(\s*["'](\.\/[^"']+\.js)["']\s*\)/g,
    )) {
      const target = match[1] ?? match[2];
      if (target) queue.push(resolve(dirname(file), target));
    }
  }
  return seen;
}

describe.skipIf(!built)('U7 in the built guest bundle (dist/public, after npm run build)', () => {
  it('has no 기록 보관 tab text, no delete-all path and no secret names', () => {
    const files = builtGuestFiles();
    expect(files.size).toBeGreaterThan(0);
    const offending: string[] = [];
    for (const [file, text] of files) {
      for (const needle of ['/retention/delete-all', '기록 보관', ...SECRET_NAMES]) {
        if (text.includes(needle)) offending.push(`${relative(repoRoot, file)}: ${needle}`);
      }
    }
    expect(offending).toEqual([]);
  });
});
