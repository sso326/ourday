// NFR2, US4.5, project.md Forbidden: the guest bundle never carries the U4 admin tab
// or any server code; the admin bundle never carries U4 server code or a secret name.
// Walks the static import graph from each page entry, type imports included (stricter
// than the build), the same way the U1 and U3 bundle tests do (copied, not imported).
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
  'process.env',
  'SERVICE_ROLE',
  'service_role',
];
const U4 = 'units/u4-flowers-messages/';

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

/** Every repository file reachable from the entry, repo-relative with forward slashes. */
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

const isServer = (file: string) => /(^|\/)server\//.test(file);

describe('U4 in the guest and admin bundles', () => {
  const guest = importGraph('apps/web/client/main.tsx');
  const admin = importGraph('apps/web/admin/main.tsx');

  it('the guest entry reaches the U4 guest pieces but not the U4 admin tab or any server code', () => {
    const files = [...guest.keys()];
    expect(files).toContain(`${U4}client/register-guest-pieces.ts`);
    expect(files).toContain(`${U4}client/FlowerCard.tsx`);
    expect(files.filter((f) => f.startsWith(`${U4}client/admin/`))).toEqual([]);
    expect(files.filter(isServer)).toEqual([]);
  });

  it('the admin entry reaches the U4 messages tab but no server code of U4 or any Unit', () => {
    const files = [...admin.keys()];
    expect(files).toContain(`${U4}client/admin/messages-tab.ts`);
    expect(files).toContain(`${U4}client/admin/MessagesTab.tsx`);
    expect(files.filter(isServer)).toEqual([]);
    // The tab is admin-only: no guest pieces (and so no pixel art) come with it (C5 BR5.5).
    expect(
      files.filter(
        (f) => f.startsWith(U4) && !f.startsWith(`${U4}client/admin/`) && !f.endsWith('copy.ts'),
      ),
    ).toEqual([]);
  });

  it('no file either entry reaches names a server secret', () => {
    const offending = [...guest.entries(), ...admin.entries()]
      .filter(([, text]) => SECRET_NAMES.some((name) => text.includes(name)))
      .map(([file]) => file);
    expect(offending).toEqual([]);
  });
});
