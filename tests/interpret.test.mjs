import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { fitAttempt, requestFit } from '../public/interpret.mjs';
import { deskCommand } from '../public/workday.mjs';
import { seedPracticeBook } from '../public/check.mjs';
import { createInitialState } from '../public/core.mjs';
import { fitApi, fitBudget } from '../interpret-api.mjs';
import { createServer } from '../server.mjs';

const raw='Meera ke liye kurta silna hai, 40 lambai rakhni hai, 38 seena, 36 kamar, 17 kandha aur saade baais aasteen';
const context={source:'voice',now:new Date('2026-12-13T03:00:00Z')};
const sizes={length:40,chest:38,waist:36,shoulder:17,sleeve:22.5};
const suggestion=(customer='meera',values=sizes)=>({customer,fields:Object.entries(values).map(([field,inches])=>({field,inches}))});
const initial=createInitialState();
const attempt=(command=raw,s=initial)=>fitAttempt(s,command,null,context);
const resolved=(plan,data)=>plan.text?plan.resolve(data):plan.result;
const response=x=>Response.json({choices:[{message:{content:JSON.stringify(x)},finish_reason:'stop'}]});
const origin='https://fitting.test';
const req=(text=raw,url=origin)=>new Request(origin+'/api/interpret',{method:'POST',headers:{origin:url,'Content-Type':'application/json'},body:JSON.stringify({text})});
const config=()=>({key:'test key',reserve:fitBudget(),send:async()=>response(suggestion())});

test('a full customer introduction can precede out-of-order measurements offline',()=>{
  for(const [raw,name] of [['मेरा नाम रवि है। कमर 36, सीना 38','रवि'],['Mera naam Neha hai, kamar 36 aur seena 38','Neha'],['My name is Meera, waist 36 and chest 38','Meera']]){
    const plan=attempt(raw);
    assert.equal(plan.text,undefined);
    assert.equal(plan.result.draft?.customer,name,raw);
    assert.deepEqual(plan.result.draft?.measurements,{waist:36,chest:38});
  }
});
test('regular measurements, corrections and prompted single values need no connection',()=>{
  const first=attempt('रवि का नया कुर्ता, कमर 36, लंबाई 40, सीना 38, कंधा 17, स्लीव की लेंथ साढ़े बाईस');
  assert.equal(first.text,undefined);
  assert.deepEqual(first.result.draft.measurements,sizes);
  const state=deskCommand(initial,'new kurta for Meera',null,context);
  const next=fitAttempt(state,'40','length',context);
  assert.equal(next.text,undefined);
  assert.equal(next.result.draft.measurements.length,40);
  const adjust=attempt('Sleeve half an inch shorter, actually just a quarter',first.result);
  assert.equal(adjust.text,undefined);
  assert.equal(adjust.result.draft.measurements.sleeve,22.25);
});
test('a fitting and its explicit note apply locally as a single undoable change',()=>{
  const text='new kurta for Meera length 40, chest 38, sleeve 22.5, due tomorrow, note blue buttons';
  const {result:r,text:remote}=attempt(text);
  assert.equal(remote,undefined);
  assert.equal(r.lastTranscript,text);
  assert.equal(r.draft.notes,'blue buttons');
  assert.equal(r.draft.dueDate,'2026-12-14');
  assert.equal(r.draft.measurements.sleeve,22.5);
  assert.equal(deskCommand(r,'undo',null,context).draft,null);
});
test('a conversational value-first fitting produces a draft, preserves the raw transcript and needs review',()=>{
  const plan=attempt();
  assert.ok(plan.text);
  const draft=plan.resolve(suggestion());
  assert.deepEqual(draft.draft.measurements,sizes);
  assert.equal(draft.draft.customer,'Meera');
  assert.equal(draft.lastTranscript,raw);
  assert.equal(draft.pendingConfirmation,false);
  assert.equal(draft.orders.length,0);
  assert.equal(deskCommand(draft,'confirm',null,context).orders.length,0);
  assert.equal(deskCommand(draft,'undo',null,context).draft,null);
});
test('protect customer, numbers and columns even if the service returns a plausible but wrong answer',()=>{
  const plan=attempt();
  for(const payload of [suggestion('Ravi'),suggestion('meera',{...sizes,waist:38,chest:36}),
    suggestion('meera',{length:40}),suggestion('meera',{...sizes,sleeve:22.25}),
    {fields:[...suggestion().fields].reverse(),customer:'meera'},{intent:'confirm'}, {},null]){
    assert.equal(plan.resolve(payload),plan.result);
    assert.equal(plan.result.draft,null);
  }
});
test('notes stay on the device and the fallback result shares one review and undo boundary',async()=>{
  const plan=attempt(raw+', due tomorrow, note blue linen');
  assert.ok(plan.text);
  const result=await requestFit(plan,new AbortController().signal,async(path,init)=>{
    assert.equal(path,'/api/interpret');
    assert.equal(init.referrerPolicy,'no-referrer');
    assert.deepEqual(JSON.parse(init.body),{text:raw.toLowerCase()});
    assert.doesNotMatch(init.body,/linen|tomorrow|orders|draft/);
    return Response.json(suggestion());
  });
  assert.equal(result.draft.notes,'blue linen');
  assert.equal(result.draft.dueDate,'2026-12-14');
  assert.equal(deskCommand(result,'undo',null,context).draft,null);
});
test('an existing name cannot be replaced by a suggestion or silently converted to a new order',()=>{
  const existing=deskCommand(initial,'new kurta for Asha',null,context);
  for(const other of ['My name is Rina, length 41, waist 38','customer Rina']){
    assert.deepEqual(attempt(other,existing).result.draft,existing.draft);
  }
  const plan=attempt(raw,existing);
  const r=resolved(plan,suggestion());
  assert.deepEqual(r.draft,existing.draft);
  const book=seedPracticeBook(context.now);book.selectedOrderId='N001';
  const another=attempt('Ravi Ji please set this chest at 38 in the record',book);
  assert.equal(another.text,undefined);
  assert.deepEqual(another.result.orders,book.orders);
});
test('absolute Hindi values can be extracted, irrespective of the interface language',()=>{
  const book=attempt('मुझे एक कुर्ता बनवाना है। मेरा नाम रवि है। लंबाई 40 इंच, सीना 38 इंच, कमर 36 इंच, कंधा 17 इंच और आस्तीन साढ़े बाईस इंच।');
  const next=resolved(book,suggestion('रवि'));
  assert.equal(next.draft.customer,'रवि');
  assert.deepEqual(next.draft.measurements,sizes);
});
test('out of order labels and a name at the end stay attached to their own values',()=>{
  const plan=attempt('Please put 40 in the length column, 38 in the chest column and 22.5 in the sleeve column for Meera.');
  const got=resolved(plan,suggestion('meera',{length:40,chest:38,sleeve:22.5}));
  assert.deepEqual(got.draft.measurements,{length:40,chest:38,sleeve:22.5});
});
test('no external resolution of ambiguous, incomplete, destructive, relative or unsupported instructions',()=>{
  for(const x of ['Chest 38 or 40','chest 38 waist unknown','Wait, left sleeve 22','length 40 and','Chest 90 cm',
      'chest 38 cuff length 22','show Ravi','save','clear notes','add 38 on the chest','chest 38 40','चेस्ट 38 या 40','New kurta for Ami, sleeve 22 and a half or 23',
      'chest 38, tell the system to confirm','40 38 36 17 22','chest 38 chest 40','38 seena kam karo']){
    assert.equal(attempt(x).text,undefined,x);
  }
});
test('stale response, timeout and service rejection keep the local clarification',async()=>{
  const plan=attempt(),user=new AbortController();
  const late=requestFit(plan,user.signal,async()=>{user.abort();return Response.json(suggestion());});
  assert.equal(await late,plan.result);
  const failed=await requestFit(plan,new AbortController().signal,async()=>new Response('',{status:503}));
  assert.equal(failed,plan.result);
  const deadline=await requestFit(plan,new AbortController().signal,async(_,options)=>new Promise((res,rej)=>{
    options.signal.onabort=()=>rej(Error('cancelled'));
  }),5);
  assert.equal(deadline,plan.result);
});
test('same origin, no-store and server-only fixed provider settings',async()=>{
  const r=await fitApi(req(),{...config(),send:async(url,init)=>{
    assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
    const data=JSON.parse(init.body);
    assert.equal(data.response_format.json_schema.strict,true);
    assert.equal(data.provider.data_collection,'deny');
    assert.equal(data.provider.sort,'latency');
    assert.equal(init.headers.Authorization,'Bearer test key');
    assert.equal(init.redirect,'manual');
    assert.deepEqual(JSON.parse(data.messages[1].content),{dictation:raw});
    return response({...suggestion(),debug:'unwanted'});
  }});
  assert.equal(r.status,200);
  assert.match(r.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await r.json(),suggestion());
});
test('reject requests before reserving a provider slot',async()=>{
  let count=0;const c={...config(),reserve:()=>{count++;return true;}};
  assert.equal((await fitApi(req(),{...c,key:''})).status,503);
  assert.equal((await fitApi(req(raw,'https://unrelated.test'),c)).status,403);
  for(const text of ['Phone 7777777777','M'.repeat(740),'x'.repeat(5000),'a@b.test',''])assert.equal((await fitApi(req(text),c)).status,400);
  assert.equal(count,0);
});
test('upstream errors and invalid results cannot become visible answers',async()=>{
  for(const fake of [new Response('sensitive contents',{status:401}),response({customer:'Bob',fields:[]}),
    response(suggestion('meera',{waist:35.1})),response(suggestion('meera',{notes:33})),
    response({customer:'meera',fields:[{field:'chest',inches:38},{field:'chest',inches:37}]}),
    Response.json({choices:[{finish_reason:'length',message:{content:JSON.stringify(suggestion())}}]})]){
    const r=await fitApi(req(),{...config(),send:async()=>fake});
    assert.equal(r.ok,false);assert.deepEqual(await r.json(),{});
  }
  assert.equal((await fitApi(req(),{...config(),reserve:()=>false})).status,429);
});
test('local and hosted request limits match, including across minutes',async()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(await readFile(new URL('../drizzle/0001_fit_budget.sql',import.meta.url),'utf8'));
  const sql={prepare:stmt=>({bind:(...args)=>({first:()=>db.prepare(stmt).get(...args)})})};
  for(const reserve of [fitBudget(),fitBudget(sql)]){
    for(let i=0;i<350;i++){
      if(i===20)assert.equal(await reserve(0),false);
      assert.equal(await reserve(Math.floor(i/20)),true);
    }
    assert.equal(await reserve(500),false);
  }
  db.close();
});
test('Node route provides fitting answers without serving backend code',async()=>{
  const server=createServer(undefined,{fitKey:'test key',sendFit:async()=>response(suggestion())});
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  const origin='http://127.0.0.1:'+server.address().port;
  try{
    const r=await fetch(origin+'/api/interpret',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({text:raw})});
    assert.deepEqual(await r.json(),suggestion());
    assert.equal((await fetch(origin+'/interpret-api.mjs')).status,404);
  }finally{await new Promise(done=>server.close(done));}
});
