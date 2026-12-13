import { readFile, writeFile, cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const target=path.join(root,'dist');
const read=name=>readFile(path.join(root,name),'utf8');
const [backend,interpret,worker,route,names]=await Promise.all([
  read('speech-api.mjs'),read('interpret-api.mjs'),read('worker/index.mjs'),read('page-route.mjs'),readdir(path.join(root,'public'))
]);
const types={
  '.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.webmanifest':'application/manifest+json','.mp4':'video/mp4','.webp':'image/webp'
};
const entries=await Promise.all(names.sort().map(async file=>{
  const type=types[path.extname(file)];
  assert(type && !file.startsWith('.'),'Unknown public file type');
  const bytes=await readFile(path.join(root,'public',file));
  return ['/'+file,['video/mp4','image/webp'].includes(type)?[type,bytes.toString('base64'),bytes.length]:[type,bytes.toString('utf8')]];
}));
const assets=Object.fromEntries(entries);
for(const f of ['index.html','book.html','fitting.webp','home.mjs','app.mjs','reader.mjs','sarvam-mic.mjs','provider.mjs']) assert(assets['/'+f]);
await rm(target,{recursive:true,force:true});
await Promise.all(['server','.openai'].map(sub=>mkdir(path.join(target,sub),{recursive:true})));
const manifest=path.join(root,'.openai/hosting.json');
const output=path.join(target,'server/index.js');
// Public GitHub clones have no site identity. The worker has the same code there.
await Promise.all([
  writeFile(output,route+'\n'+backend+'\n'+interpret+'\nconst ASSETS='+JSON.stringify(assets)+';\n'+worker),
  cp(manifest,path.join(target,'.openai/hosting.json')).catch(e=>{if(e.code!=='ENOENT')throw e;})
]);
const {default:built}=await import(new URL('../dist/server/index.js',import.meta.url));
const check=(file,headers={})=>built.fetch(new Request('https://naap.local/'+file,{headers}),{});
const [home,module,clip,api,privateFile]=await Promise.all([
  check(''),check('sarvam-mic.mjs'),check('demo.mp4',{range:'bytes=4-7'}),check('api/speech'),check('.env')
]);
assert.match(await home.text(),/home[.]mjs/);
const pages=await Promise.all(['?book=1','?practice=1&lang=hi','?whatsapp=setup','?check=1','book'].map(x=>check(x).then(r=>r.text())));
for(const html of pages) assert.match(html,/entry[.]mjs/);
const art=await check('fitting.webp');
assert.equal(art.headers.get('content-type'),'image/webp');
assert.equal(Buffer.from(await art.arrayBuffer()).subarray(8,12).toString(),'WEBP');
assert.match(module.headers.get('content-type'),/javascript/);
assert.equal(clip.status,206);
assert.equal(await clip.text(),'ftyp');
assert.deepEqual(await api.json(),{available:false});
assert.equal(privateFile.status,404);
const caps=async env=>(await built.fetch(new Request('https://naap.local/api/speech?provider=all'),env)).json();
assert.deepEqual(await caps({}),{sarvam:false,elevenlabs:false});
assert.deepEqual(await caps({DB:{},ELEVENLABS_API_KEY:'fixture'}),{sarvam:false,elevenlabs:true});
assert.deepEqual(await caps({DB:{},SARVAM_API_KEY:'fixture',ELEVENLABS_API_KEY:'another'}),{sarvam:true,elevenlabs:true});
assert.equal((await built.fetch(new Request('https://naap.local/api/interpret',{method:'POST',headers:{origin:'https://naap.local'}}),{})).status,503);
console.log('Verified Worker, public files, demo range, and keyless operation.');
