import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.mjs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('server works without keys, serves module MIME types, and never exposes source outside public', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'naap-server-'));
  await writeFile(path.join(directory, 'index.html'), '<h1>Naap</h1>');
  await writeFile(path.join(directory, 'app.mjs'), 'export const app = true;');
  const server = createServer(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(url + '/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).app, 'Naap');
    assert.match(await (await fetch(url + '/')).text(), /Naap/);
    assert.match((await fetch(url + '/app.mjs')).headers.get('content-type'), /javascript/);
    assert.equal((await fetch(url + '/.env')).status, 404);
    assert.equal((await fetch(url + '/%2e%2e%2fpackage.json')).status, 403);
    assert.equal((await fetch(url + '/', { method: 'POST' })).status, 405);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(directory, {recursive:true,force:true});
  }
});
