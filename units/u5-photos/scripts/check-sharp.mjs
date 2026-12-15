// Container check for the image tool (plan Step 18; infrastructure design cicd-pipeline.md
// step 4). Run it where the app runs, from the app folder (/app in the image), so sharp
// is loaded from the same production node_modules the built server uses:
//
//   node units/u5-photos/scripts/check-sharp.mjs                       (this computer)
//   docker run --rm -i <image> node --input-type=module - < units/u5-photos/scripts/check-sharp.mjs
//
// The runtime image holds only dist/ and node_modules, not this file, so it is fed on stdin.
// It makes a small JPEG and PNG with sharp, reads each back the way the server does
// (auto-orient, flatten, resize, JPEG out), prints one line per format and exits 1 on
// any failure. It reads no secret and opens no network connection.
import console from 'node:console';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import process from 'node:process';

const require = createRequire(join(process.cwd(), 'package.json'));

async function main() {
  const sharp = require('sharp');
  console.log(`sharp ${sharp.versions.sharp}, libvips ${sharp.versions.vips}`);
  const base = sharp({
    create: { width: 64, height: 48, channels: 3, background: { r: 200, g: 120, b: 80 } },
  });
  const samples = {
    jpeg: await base.clone().jpeg({ quality: 90 }).toBuffer(),
    png: await base.clone().png().toBuffer(),
  };
  for (const [format, bytes] of Object.entries(samples)) {
    const meta = await sharp(bytes).metadata();
    if (meta.format !== format) throw new Error(`${format}: read back as ${meta.format}`);
    const out = await sharp(bytes, { failOn: 'error', autoOrient: true })
      .flatten({ background: '#ffffff' })
      .resize({ width: 32, height: 32, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    if (out.info.format !== 'jpeg' || out.info.width !== 32) {
      throw new Error(`${format}: unexpected output ${out.info.format} ${out.info.width}`);
    }
    console.log(
      `${format}: ok (${meta.width}x${meta.height} -> ${out.info.width}x${out.info.height} jpeg)`,
    );
  }
  console.log('check-sharp: ok');
}

main().catch((error) => {
  console.error(`check-sharp: failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
