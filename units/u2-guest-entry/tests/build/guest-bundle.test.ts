// NFR3, project.md Forbidden: no server secret ever reaches the guest browser bundle.
// Walks the static import graph from the guest page entry (type imports included,
// stricter than the build) and reads every file it reaches.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const fromRoot = (path: string) => resolve(repoRoot, path);
const IMPORT_PATTERN =
  /(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;
const EXTENSIONS = ['', '.ts', '.tsx', '/index.ts', '/index.tsx'];
const SECRET_NAMES = ['RECOVERY_HASH_SECRET', 'CLIENT_IP_HASH_SECRET', 'DATABASE_URL', 'process.env'];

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

describe('guest bundle carries no server secrets', () => {
  const guest = importGraph('apps/web/client/main.tsx');

  it('reaches the U2 guest pieces but no server code of any Unit', () => {
    const files = [...guest.keys()];
    expect(files).toContain('units/u2-guest-entry/client/register-u2.ts');
    expect(files.filter((f) => /(^|\/)server\//.test(f))).toEqual([]);
  });

  it('no file the guest entry reaches names a server secret', () => {
    const offending = [...guest.entries()]
      .filter(([, text]) => SECRET_NAMES.some((name) => text.includes(name)))
      .map(([file]) => file);
    expect(offending).toEqual([]);
  });
});
