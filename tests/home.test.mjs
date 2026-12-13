import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleFitting} from '../public/sample.mjs';
import {publicPage} from '../page-route.mjs';
import {createServer} from '../server.mjs';

test('the landing example matches a real repeatable local correction in both languages',()=>{
  for(const hi of [true,false]){
    const [a,b,c]=sampleFitting(hi);
    assert.equal(a.customer,hi?'रवि':'Ravi');
    assert.equal(a.measurements.sleeve,23);
    assert.equal(b.measurements.sleeve,22.5);
    assert.deepEqual({...a.measurements,sleeve:22.5},c.measurements);
    assert.equal(c.id,'N001');
    assert.equal(c.versions.length,1);
    assert.notEqual(sampleFitting(hi)[0],a);
  }
});
test('home, book, tape check, WhatsApp, demo, and old links remain distinct', async t=>{
  const server=createServer();
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>server.close());
  const site='http://127.0.0.1:'+server.address().port;
  await Promise.all(['/', '/?lang=hi','/?book=1','/book','/?practice=1&lang=hi','/?check=1','/?check=demo','/?whatsapp=setup','/index.html?book=1'].map(async path=>{
    const expected=path==='/'||path==='/?lang=hi'?'index':'book';
    assert.equal(publicPage(new URL(site+path)),'/'+expected+'.html');
    const r=await fetch(site+path);
    assert.equal(r.status,200);
    const html=await r.text();
    assert.match(html,expected==='index'?/home[.]mjs/:/entry[.]mjs/);
    if(expected==='index')assert.match(html,/#wa-link=/);
  }));
  assert.equal(publicPage(new URL(site+'/demo')),'/demo.html');
  assert.equal((await fetch(site+'/fitting.webp',{method:'HEAD'})).headers.get('content-type'),'image/webp');
});
