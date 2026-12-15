// NFR2, NFR3, project.md Forbidden, infrastructure design cicd-pipeline.md: the guest
// bundle never carries the U5 admin tab, any server code, the image or storage packages
// (sharp, @aws-sdk/*) or a Tigris secret name; the admin bundle never carries server code,
// those packages or a secret name. Walks the static import graph from each page entry,
// type imports included (stricter than the build), the same way the U1, U3 and U4 bundle
// tests do (copied, not imported).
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
  'AWS_SECRET_ACCESS_KEY',
  'AWS_ACCESS_KEY_ID',
  'AWS_ENDPOINT_URL_S3',
  'BUCKET_NAME',
  'PHOTO_STORAGE',
  'DATABASE_URL',
  'CLIENT_IP_HASH_SECRET',
  'RECOVERY_HASH_SECRET',
  'process.env',
  'SERVICE_ROLE',
  'service_role',
];
const SERVER_PACKAGES = /^(sharp|@aws-sdk\/|@fastify\/|fastify$|@electric-sql\/|pg$|node:)/;
const U5 = 'units/u5-photos/';

interface Graph {
  readonly files: Map<string, string>;
  readonly packages: Set<string>;
}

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

/** Every repository file reachable from the entry, plus every package it names. */
function importGraph(entry: string): Graph {
  const files = new Map<string, string>();
  const packages = new Set<string>();
  const queue = [fromRoot(entry)];
  while (queue.length > 0) {
    const file = queue.pop();
    if (file === undefined) break;
    const key = relative(repoRoot, file).split('\\').join('/');
    if (files.has(key)) continue;
    const text = readFileSync(file, 'utf8');
    files.set(key, text);
    if (file.endsWith('.css')) continue;
    for (const match of text.matchAll(IMPORT_PATTERN)) {
      const specifier = match[1] ?? match[2] ?? match[3];
      if (!specifier) continue;
      const target = resolveImport(file, specifier);
      if (target) queue.push(target);
      else packages.add(specifier);
    }
  }
  return { files, packages };
}

const isServer = (file: string) => /(^|\/)server\//.test(file);

describe('U5 in the guest and admin bundles', () => {
  const guest = importGraph('apps/web/client/main.tsx');
  const admin = importGraph('apps/web/admin/main.tsx');

  it('the guest entry reaches the U5 guest pieces but not the U5 admin tab or any server code', () => {
    const files = [...guest.files.keys()];
    expect(files).toContain(`${U5}client/register-guest-pieces.ts`);
    expect(files).toContain(`${U5}client/PhotoSheet.tsx`);
    expect(files.filter((f) => f.startsWith(`${U5}client/admin/`))).toEqual([]);
    expect(files.filter(isServer)).toEqual([]);
  });

  it('the admin entry reaches the U5 photos tab but no server code and no guest pieces', () => {
    const files = [...admin.files.keys()];
    expect(files).toContain(`${U5}client/admin/photos-tab.ts`);
    expect(files).toContain(`${U5}client/admin/PhotosTab.tsx`);
    expect(files.filter(isServer)).toEqual([]);
    // Admin-only: no guest pieces come with it (C5 BR5.5).
    expect(
      files.filter(
        (f) => f.startsWith(U5) && !f.startsWith(`${U5}client/admin/`) && !f.endsWith('copy.ts'),
      ),
    ).toEqual([]);
  });

  it('neither entry names sharp, the S3 packages or any other server package', () => {
    const offending = [...guest.packages, ...admin.packages].filter((p) => SERVER_PACKAGES.test(p));
    expect(offending).toEqual([]);
  });

  it('no file either entry reaches names a server secret', () => {
    const offending = [...guest.files.entries(), ...admin.files.entries()]
      .filter(([, text]) => SECRET_NAMES.some((name) => text.includes(name)))
      .map(([file]) => file);
    expect(offending).toEqual([]);
  });
});
