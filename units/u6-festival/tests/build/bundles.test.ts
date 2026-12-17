// What each page entry reaches (project.md Forbidden: no server code or server secret names
// in browser bundles; cicd-pipeline "지킴 검사"): the guest entry carries neither the mode tab
// nor the venue screen nor U6 server code; the admin and venue entries carry no server code
// and no secret names. Walks the static import graph, type imports included (stricter than
// the build). Same walk as U3's admin-bundle test, kept inside U6.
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
  'RECOVERY_HASH_SECRET',
  'AWS_SECRET_ACCESS_KEY',
  'process.env',
  'SERVICE_ROLE',
  'service_role',
];

function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith('@contracts/'))
    base = fromRoot(`shared/contracts/${specifier.slice('@contracts/'.length)}`);
  else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier);
  else return null; // a package (react, zod, ...)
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

describe('U6 in the page bundles', () => {
  const guest = importGraph('apps/web/client/main.tsx');
  const admin = importGraph('apps/web/admin/main.tsx');
  const venue = importGraph('apps/web/venue/main.tsx');

  it('the guest entry reaches the U6 guest pieces but not the mode tab, the venue or U6 server code', () => {
    const files = [...guest.keys()];
    expect(files).toContain('units/u6-festival/client/register-guest-pieces.ts');
    expect(
      files.filter((f) =>
        /^units\/u6-festival\/(client\/admin\/|client\/venue\/|server\/)/.test(f),
      ),
    ).toEqual([]);
    expect(serverFiles(guest)).toEqual([]);
    expect(secretsIn(guest)).toEqual([]);
  });

  it('the admin entry reaches the mode tab, no server code and no secret names', () => {
    expect([...admin.keys()]).toContain('units/u6-festival/client/admin/mode-tab.ts');
    expect(
      [...admin.keys()].filter((f) => f.startsWith('units/u6-festival/client/venue/')),
    ).toEqual([]);
    expect(serverFiles(admin)).toEqual([]);
    expect(secretsIn(admin)).toEqual([]);
  });

  it('the venue entry reaches U1, the U6 venue pieces and the U4 venue flower layer only: no admin console, no server code, no secrets', () => {
    const files = [...venue.keys()];
    expect(files).toContain('units/u6-festival/client/venue/register-venue-pieces.ts');
    expect(files).toContain('units/u4-flowers-messages/client/venue-pieces.ts');
    expect(files.filter((f) => f.startsWith('units/u3-admin-core/'))).toEqual([]);
    expect(files.filter((f) => f.startsWith('units/u6-festival/client/admin/'))).toEqual([]);
    expect(files.filter((f) => f.startsWith('units/u4-flowers-messages/client/admin/'))).toEqual(
      [],
    );
    expect(
      files.filter(
        (f) =>
          f.startsWith('units/') &&
          !f.startsWith('units/u1-first-slice/client/') &&
          !f.startsWith('units/u1-first-slice/domain/') &&
          !f.startsWith('units/u4-flowers-messages/client/') &&
          !f.startsWith('units/u4-flowers-messages/domain/') &&
          !f.startsWith('units/u6-festival/client/') &&
          !f.startsWith('units/u6-festival/domain/'),
      ),
    ).toEqual([]);
    expect(serverFiles(venue)).toEqual([]);
    expect(secretsIn(venue)).toEqual([]);
  });

  it('the venue page mounts the U4 flower layer and its subscription next to the U6 pieces', () => {
    const main = venue.get('apps/web/venue/main.tsx') ?? '';
    expect(main).toMatch(/createU4VenuePieces\(\{\s*assets\s*\}\)/);
    expect(main).toMatch(/layers:\s*\[\.\.\.u6\.layers,\s*\.\.\.u4\.layers\]/);
    expect(main).toMatch(/subscriptions:\s*\[\.\.\.u6\.subscriptions,\s*\.\.\.u4\.subscriptions\]/);
  });

  it('the venue page has its own root, the boot placeholder and no guest boot data', () => {
    const html = readFileSync(fromRoot('apps/web/venue.html'), 'utf8');
    expect(html).toContain('id="venue-root"');
    expect(html).toContain('<!--ourday-venue-->');
    expect(html).toContain('./venue/main.tsx');
    expect(html).not.toContain('ourday-boot');
  });
});
