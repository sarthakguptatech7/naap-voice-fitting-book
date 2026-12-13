import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createInitialState} from '../public/core.mjs';
import {GARMENTS, fieldsFor, maxInches} from '../public/garments.mjs';
import {plate, smallPlate} from '../public/plates.mjs';
import {parseStoredBook, parseBackup, validateBookState} from '../public/backup.mjs';
import {shareText,describeFit} from '../public/slip.mjs';
import {editDigits,validInches} from '../public/keypad.mjs';
import {deskCommand} from '../public/workday.mjs';
import {fitAttempt,requestFit} from '../public/interpret.mjs';
import {fitApi,fitBudget} from '../interpret-api.mjs';

const context={source:'voice',now:'2026-12-13T01:00:00.000Z'};
const enter=(s,phrase,asked=null)=>deskCommand(s,phrase,asked,context);
const apply=(...commands)=>commands.reduce((s,c)=>enter(s,c),createInitialState());

test('mixed books survive reload and backup with the exact garment, notes and measurement schema',()=>{
  const state=createInitialState();
  for(const g of GARMENTS){
    const numbers=fieldsFor(g.key).map((f,i)=>f.label+' '+(maxInches(g.key,f.key)>100?220.25:16+i));
    const saved=apply('new '+g.label+' for Meera',numbers.join(', '),'basis finished','note Red fabric','review','confirm');
    const order=saved.orders[0];
    assert.equal(order?.garment,g.key);
    const id='N'+String(state.orders.length+1).padStart(3,'0');
    state.orders.push({...order,id});
    for (const lang of ['en','hi']){
      const text=shareText(order,lang);
      assert.ok(text.includes(lang==='en'?g.label:g.hi));
      assert.ok(describeFit(order,null,lang).includes(lang==='en'?g.label:g.hi));
      assert.doesNotMatch(text,/undefined|NaN/);
      for(const f of fieldsFor(order))assert.ok(text.includes(lang==='en'?f.label:f.hi));
    }
  }
  const payload={format:'naap-fitting-book-backup',schemaVersion:1,exportedAt:context.now,state};
  assert.deepEqual(parseBackup(JSON.stringify(payload)).state.orders,state.orders);
  assert.deepEqual(parseStoredBook(JSON.stringify({state})).state.orders,state.orders);
  const bad=structuredClone(state);bad.orders.find(o=>o.garment==='trousers').versions[0].garment='pants';
  assert.throws(()=>validateBookState(bad));
  const wrong=structuredClone(state);wrong.orders.find(o=>o.garment==='sari').measurements.chest=36;
  assert.throws(()=>validateBookState(wrong));
});

test('every garment has a bilingual field guide and a row icon for each measurement',async()=>{
  const cache=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  for(const file of ['garments.mjs','plates.mjs','kurta.mjs'])assert.ok(cache.includes(file));
  const shapes=new Set();
  for(const g of GARMENTS){
    shapes.add(plate(g.key,null,{},false).replace(/aria-label="[^"]*"/,''));
    for(const f of fieldsFor(g.key)){
      for(const hi of [true,false]){
        const main=plate(g.key,f.key,{[f.key]:22.25},hi);
        assert.ok(main.includes(hi?g.hi:g.label));assert.ok(main.includes('22.25'));
        assert.match(main,/role="img"/);assert.match(smallPlate(g.key,f.key),/class="measurement-glyph"/);
        assert.doesNotMatch(main+smallPlate(g.key,f.key),/undefined|NaN|Infinity/);
      }
    }
  }
  assert.equal(shapes.size,GARMENTS.length);
});

test('metres and yards are accepted only for a named draped fabric length or a matching question',()=>{
  for(const phrase of ['length 5.5 metres','length 5.5m','लंबाई साढ़े पाँच मीटर','length five and a half meters']){
    const s=apply('new sari for Ravi',phrase+', width 44, waist 32, drop 40, pallu 42');
    assert.deepEqual(s.draft.measurements,{length:216.5,width:44,waist:32,drop:40,pallu:42},phrase);
    assert.equal(s.fabricConversion.rounded,true);
    assert.equal(enter(s,'review').fabricConversion,undefined);
    assert.deepEqual(enter(s,'undo').draft.measurements,{});
  }
  assert.equal(enter(apply('new sari for Ravi'),'6 yards','length').draft.measurements.length,216);
  assert.equal(apply('new dhoti for Ravi length चार मीटर').draft.measurements.length,157.5);
  for(const phrase of ['width 2 metres','length 5 metres or 6 metres','waist 2 yards','length 42 cm','length 11 metres','5.5 meters']){
    assert.deepEqual(apply('new sari for Ravi',phrase).draft.measurements,{},phrase);
  }
  assert.deepEqual(apply('new jeans for Ravi','length 2 metres').draft.measurements,{});
  const keys=(string,maximum)=>[...string].reduce((s,k)=>editDigits(s,k,{maximum}),'');
  assert.equal(keys('216½',400),'216.5');
  assert.equal(validInches('216.5',400),true);
  assert.equal(validInches('400.25',400),false);
  assert.equal(validInches('216.5'),false);
});

test('online interpretation is limited to the current garment, preserves sizes over 100 and rejects relabelling',async()=>{
  const raw='Ravi ke liye saree silni hai, 216 lambai rakhni hai, 44 chaudai, 32 kamar, 40 drop aur 42 pallu';
  const plan=fitAttempt(createInitialState(),raw,null,context);
  const values={length:216,width:44,waist:32,drop:40,pallu:42};
  const expected={customer:'ravi',fields:Object.entries(values).map(([field,inches])=>({field,inches}))};
  const scope=fieldsFor('sari').map(f=>f.key);
  assert.deepEqual(plan.garment,'sari');
  assert.equal(plan.resolve({...expected,fields:[...expected.fields].reverse()}),plan.result);
  const got=await requestFit(plan,new AbortController().signal,async(path,request)=>{
    assert.deepEqual(JSON.parse(request.body).columns,scope);
    const origin='https://naap.test';
    const req=new Request(origin+path,{method:'POST',headers:{...request.headers,origin},body:request.body});
    return fitApi(req,{reserve:fitBudget(),key:'test-key',send:async(_,init)=>{
      const schema=JSON.parse(init.body).response_format.json_schema.schema;
      assert.deepEqual(schema.properties.fields.items.properties.field.enum,scope);
      return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(expected)}}]});
    }});
  });
  assert.equal(got.draft?.garment,'sari');
  assert.deepEqual(got.draft.measurements,values);
  assert.equal(got.draft.customer,'Ravi');
  assert.equal(got.orders.length,0);
  assert.equal(fitAttempt(got,'new jeans for Ravi, hip 38',null,context).text,undefined);
});

test('a recognition error in the new sari command cannot override a correction or guess a name',()=>{
  for(const raw of ['New sorry for Ravi.', 'New saree for Ravi.', 'new sari for Ravi', 'न्यू सॉरी फॉर रवि']){
    const s=enter(createInitialState(),raw);
    assert.equal(s.draft?.garment,'sari',raw);
    assert.ok(['Ravi','रवि'].includes(s.draft.customer));
    assert.equal(s.lastTranscript,raw);
  }
  const kurta=apply('new kurta for Ravi','sleeve 22, sorry, sleeve 22.25');
  assert.equal(kurta.draft.garment,'kurta');
  assert.equal(kurta.draft.measurements.sleeve,22.25);
  const raw='New jeans for a sure waist thirty two, hip thirty eight.';
  const plan=fitAttempt(createInitialState(),raw,null,context);
  assert.equal(plan.text,undefined);
  assert.equal(plan.result.draft?.customer,'');
  assert.deepEqual(plan.result.draft.measurements,{waist:32,hip:38});
  assert.equal(plan.result.nameUnclear,true);
  assert.equal(enter(plan.result,'review').pendingConfirmation,false);
  const resolved=enter(plan.result,'customer Asha');
  assert.equal(resolved.draft.customer,'Asha');
  assert.equal(resolved.nameUnclear,undefined);
  assert.deepEqual(fitAttempt(kurta,raw,null,context).result.draft,kurta.draft);
});
