import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from '../server.mjs';
import { localBudget, hostedBudget, speechApi } from '../speech-api.mjs';
import { checkTurn, exampleCheck, startCheck } from '../public/check.mjs';

const key='server-fixture-credential', origin='https://naap.example';
function wave(seconds=1) {
  const b=Buffer.alloc(44+32000*seconds);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(16000,24); b.writeUInt32LE(32000,28);
  b.writeUInt16LE(2,32); b.writeUInt16LE(16,34); b.write('data',36);
  b.writeUInt32LE(b.length-44,40);
  for(let i=44;i<b.length;i+=2)b.writeInt16LE(Math.sin(i/13)*3000,i);
  return b;
}
function clip(lang='hi-IN',body=wave(),extra={}) {
  return new Request(origin+'/api/speech?lang='+lang,{method:'POST',body,
    headers:{origin,'content-type':'audio/wav',...extra}});
}
const ok=async()=>Response.json({transcript:'आस्तीन 22.5 inch.',request_id:'private-id'});
const config=()=>({key,send:ok,reserve:localBudget()});
test('keyless mode and capability checks never return server secrets',async()=>{
  for(const [options,expected] of [[{},false],[config(),true]]) {
    const r=await speechApi(new Request(origin+'/api/speech'),options);
    assert.deepEqual(await r.json(),{available:expected});
    assert.match(r.headers.get('cache-control'),/no-store/);
  }
  assert.equal((await speechApi(clip(),{})).status,503);
});
test('origin, type, length, malformed PCM, silence and language checks run before spending',async()=>{
  let used=0;
  const opt={key,reserve(){used++;return true;},send:ok};
  const silent=wave();silent.fill(0,44);
  for(const [request,status] of [
    [clip('hi-IN',wave(),{origin:'https://wrong.example'}),403],
    [clip('hi-IN',wave(),{'sec-fetch-site':'cross-site'}),403],
    [clip('fr-FR'),400],[clip('en-IN',wave(),{'content-type':'text/plain'}),415],
    [clip('hi-IN',wave(28.01)),413],[clip('en-IN',Buffer.alloc(6000)),400],
    [clip('hi-IN',silent),422],[clip('hi-IN',wave(),{'content-length':'9999999'}),413]
  ]) assert.equal((await speechApi(request,opt)).status,status);
  assert.equal(used,0);
});
test('server fixes provider, script mode, language, vocabulary and redirects, returning only a transcript',async()=>{
  let observed;
  const answer=await speechApi(clip('hi-IN',wave(28)),{...config(),send:async (url,options)=>{
    const body=await new Response(options.body,{headers:options.headers}).formData();
    observed={url,...options,body};
    return ok();
  }});
  assert.equal(observed.url,'https://api.sarvam.ai/speech-to-text');
  assert.equal(observed.redirect,'manual');
  assert.equal(observed.headers.get('api-subscription-key'),key);
  assert.equal(observed.body.get('file').size,896044);
  assert.equal(observed.body.get('model'),'saaras:v4');
  assert.equal(observed.body.get('language_code'),'hi-IN');
  assert.equal(observed.body.get('mode'),'codemix');
  const terms=JSON.parse(observed.body.get('keyterms'));
  assert.ok(terms.length<=50 && terms.every(t=>t.length<=64));
  for (const term of ['आस्तीन','सवा','साढ़े','पौने','chest','waist','length']) assert.ok(terms.includes(term));
  const payload=await answer.json();
  assert.deepEqual(payload,{transcript:'आस्तीन 22.5 inch.'});
  const turn=checkTurn(startCheck(exampleCheck()),payload.transcript,'voice');
  assert.equal(turn.pending.q,90);
  assert.equal(turn.seen.length,0);
});
test('long requests charge the actual number of seconds rounded up, without changing the budget cap',async()=>{
  const charges=[];
  for(const seconds of [12.25,25.75,28]){
    const response=await speechApi(clip('en-IN',wave(seconds)),{
      ...config(),reserve(s){charges.push(s);return true;}
    });
    assert.equal(response.status,200);
  }
  assert.deepEqual(charges,[13,26,28]);
});
test('unreadable and non-quarter speech does not create a tape reading',()=>{
  for(const phrase of ['आस्तीन 7.22।','आस्तीन से माबाईस।','आस्तीन कंधे से।']) {
    const turn=checkTurn(startCheck(exampleCheck()),phrase,'voice');
    assert.equal(turn.pending,null);
    assert.equal(turn.seen.length,0);
  }
});
test('provider errors, quota, cancellation and malformed responses never issue commands or leak details',async()=>{
  for(const [send,status] of [
    [async()=>new Response(key,{status:401}),502],[async()=>new Response(key,{status:402}),429],
    [async()=>new Response(key,{status:429}),429],[async()=>Response.json({transcript:key}),502],
    [async()=>Response.json({transcript:'  '}),422],[async()=>{throw Error(key);},502],
    [async()=>new Response('bad'),502],
    [(_,o)=>new Promise((_,reject)=>o.signal.addEventListener('abort',()=>reject(Error(key)))),504]
  ]) {
    const response=await speechApi(clip(),{...config(),send,timeout:20});
    assert.equal(response.status,status);
    assert.doesNotMatch(await response.text(),/server-fixture|transcript/);
  }
  for(const reserve of [()=>false,()=>{throw Error('storage');}]) {
    const res=await speechApi(clip(),{...config(),reserve});
    assert.ok([429,503].includes(res.status));
  }
});
test('hosted and local limits cap request bursts and aggregate seconds across callers',async()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(await readFile(new URL('../drizzle/0000_voice_budget.sql',import.meta.url),'utf8'));
  const hosted=hostedBudget({prepare(sql){return{bind(...args){return{first:()=>db.prepare(sql).get(...args)};}};}});
  for(const reserve of [hosted,localBudget()]) {
    for(let i=0;i<450;i++) {
      const slot=Math.floor(i/45);
      assert.equal(await reserve(12,slot),true);
      if(i%45===44) assert.equal(await reserve(1,slot),false);
    }
    assert.equal(await reserve(1,500),false);
  }
  db.close();
});
test('Node serves the same speech route and never serves the private module',async()=>{
  const server=createServer(undefined,{key,send:ok});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const base='http://127.0.0.1:'+server.address().port;
    const get=await fetch(base+'/api/speech');
    assert.deepEqual(await get.json(),{available:true});
    const post=await fetch(base+'/api/speech?lang=en-IN',{method:'POST',
      headers:{origin:base,'content-type':'audio/wav'},body:wave()});
    assert.deepEqual(await post.json(),{transcript:'आस्तीन 22.5 inch.'});
    assert.equal((await fetch(base+'/speech-api.mjs')).status,404);
  } finally { await new Promise(resolve=>server.close(resolve)); }
});

test('only server-configured providers appear, without leaking either key or falling back',async()=>{
  const get=provider=>new Request(origin+'/api/speech?provider='+provider);
  const one={elevenKey:'only-eleven',reserve:localBudget()};
  assert.deepEqual(await (await speechApi(get('all'),one)).json(),{sarvam:false,elevenlabs:true});
  assert.deepEqual(await (await speechApi(get('all'),{...one,key})).json(),{sarvam:true,elevenlabs:true});
  assert.equal((await speechApi(clip(),one)).status,503);
  for(const id of ['browser','other','elevenlabs&provider=sarvam','all']){
    const req=clip();
    const r=await speechApi(new Request(req.url+'&provider='+id,req),{...one,key});
    assert.equal(r.status,400);
  }
});
test('Scribe sends one bounded WAV with mixed-language hints, and returns only the plain transcript',async()=>{
  for(const lang of ['hi-IN','en-IN']){
    const req=clip(lang);
    const r=await speechApi(new Request(req.url+'&provider=elevenlabs',req),{
      key,elevenKey:'eleven-fixture',reserve:localBudget(),async send(url,init){
        assert.equal(url,'https://api.elevenlabs.io/v1/speech-to-text');
        assert.equal(init.headers.get('xi-api-key'),'eleven-fixture');
        assert.equal(init.headers.has('api-subscription-key'),false);
        assert.equal(init.redirect,'manual');
        const form=await new Response(init.body,{headers:init.headers}).formData();
        assert.equal(form.get('file').size,32044);
        assert.equal(form.get('language_code'),lang.slice(0,2));
        assert.equal(form.get('secondary_language_codes'),lang==='hi-IN'?'en':'hi');
        assert.equal(form.get('model_id'),'scribe_v3');
        assert.equal(form.get('tag_audio_events'),'false');
        const hints=form.getAll('keyterms');
        assert.ok(hints.length>0 && hints.length<=50);
        for(const term of ['आस्तीन','सवा','साढ़े','पौने','chest','waist','length','kurta']) assert.ok(hints.includes(term));
        assert.ok(hints.every(term=>term.length<=50 && !/[\d०-९]/u.test(term)));
        assert.equal(form.get('numbers_format'),lang==='hi-IN'?'words':'digits');
        return Response.json({text:'  आस्तीन 22.5 inch. ',transcript:'confirm',words:[{text:'hidden'}]});
      }
    });
    const payload=await r.json();
    assert.deepEqual(payload,{transcript:'आस्तीन 22.5 inch.'});
    assert.equal(checkTurn(startCheck(exampleCheck()),payload.transcript,'voice').pending.q,90);
  }
});
test('ElevenLabs errors never forward a command or trigger a second request',async()=>{
  for(const [reply,expected] of [[{text:key},502],[{text:'eleven-fixture'},502],[{text:''},422],[{transcript:'Confirm'},502],[401,502],[429,429]]){
    const req=clip(), next=new Request(req.url+'&provider=elevenlabs',req);
    let calls=0;
    const r=await speechApi(next,{key,elevenKey:'eleven-fixture',reserve:localBudget(),async send(){
      calls++;
      return typeof reply==='number'?new Response('internal',{status:reply}):Response.json(reply);
    }});
    assert.equal(r.status,expected);assert.equal(calls,1);
    assert.doesNotMatch(await r.text(),/internal|fixture|transcript|Confirm/);
  }
});
