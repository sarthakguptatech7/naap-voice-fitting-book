import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = path.join(root, 'public');
const target = path.join(root, 'dist');
const files = await readdir(source);
if (!files.includes('index.html') || !files.includes('app.mjs') || !files.includes('core.mjs')) {
  throw new Error('The application source is incomplete.');
}
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
await cp(source, target, { recursive: true });
console.log('Built the same static application used by Docker into dist/.');
