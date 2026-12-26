import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

/** What a phone downloads the first time, compressed, in KB. */
const BUDGET = { js: 140, css: 12 };

const folder = new URL('../dist/assets/', import.meta.url);
for (const [extension, limit] of Object.entries(BUDGET)) {
  const files = readdirSync(folder).filter((name) => name.endsWith(`.${extension}`));
  const bytes = files.reduce(
    (total, name) => total + gzipSync(readFileSync(new URL(name, folder))).length,
    0,
  );
  const size = bytes / 1024;
  process.stdout.write(`${extension}: ${size.toFixed(1)} of ${limit} KB\n`);
  if (files.length === 0 || size > limit) process.exitCode = 1;
}
