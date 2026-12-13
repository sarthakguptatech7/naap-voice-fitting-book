import test from 'node:test';
import assert from 'node:assert/strict';
import { changeMobile, createInitialState } from '../public/core.mjs';
import { seedPracticeBook } from '../public/check.mjs';
import { parseBackup, parseStoredBook } from '../public/backup.mjs';
import { bookAttempt } from '../public/shop.mjs';
import { approved } from '../public/yaad.mjs';

// Exercise the post-transcription entry point, not a mock memory store.
const now='2026-12-13T08:00:00.000Z';
const step=(s,text,options={})=>bookAttempt(s,text,null,{now,source:'voice',...options}).result;
const run=(s,...texts)=>texts.reduce((prev,text)=>step(prev,text),s);
const practice=()=>seedPracticeBook(now);
const ravi=()=>step(practice(),'Show Ravi');
const tagged=()=>run(ravi(),'Remember this fit as blue Diwali','confirm');
const revised=()=>run(tagged(),'edit order N001','sleeve 23','read back','confirm');
const restore=state=>parseBackup(JSON.stringify({format:'naap-fitting-book-backup',schemaVersion:1,exportedAt:now,state})).state;
const reload=state=>parseStoredBook(JSON.stringify({state,updatedAt:now})).state;
const first={id:'N001',version:1};

test('judge sequence keeps the customer-approved sleeve even when the latest slip differs',()=>{
  const before=revised();
  assert.equal(before.orders[0].version,2);
  assert.equal(before.orders[0].measurements.sleeve,23);
  assert.equal(approved(before)[0].measurements.sleeve,22.5);
  const usual=step(before,'repeat order N001');
  assert.equal(usual.draft.copiedFrom.version,2);
  assert.equal(usual.draft.measurements.sleeve,23);
  const found=step(before,'Ravi wala Diwali ka blue kurta dikhao');
  assert.equal(found.memory.kind,'found');
  assert.deepEqual(found.memory.ref,first);
  assert.equal(found.selectedOrderId,null);
  assert.equal(found.draft,null);
  const next=step(found,'Same fitting rakho, length ek inch badha do, white colour mein');
  assert.deepEqual(next.draft.measurements,{length:41,chest:38,waist:36,shoulder:17,sleeve:22.5});
  assert.equal(next.draft.notes,'white colour');
  assert.equal(next.pendingConfirmation,false);
  assert.equal(step(next,'confirm').orders.length,2);
  const saved=run(next,'read back','confirm');
  assert.equal(saved.orders[2].id,'N003');
  assert.equal(saved.orders[2].copiedFrom.version,1);
  assert.equal(saved.orders[2].copiedFrom.orderId,'N001');
  assert.deepEqual(saved.orders[2].measurements,next.draft.measurements);
  assert.deepEqual(saved.orders.slice(0,2),before.orders);
  assert.deepEqual(approved(saved),approved(before));
  assert.deepEqual(restore(saved).orders,saved.orders);
});

test('a real fresh book can remember a finished fitting without inheriting sensitive details on repeat',()=>{
  const s=run(createInitialState(),'New kurta for Mira, length 39, chest 37, waist 34, shoulder 16, sleeve 21',
    'finished garment measurements','note festival buttons','due 20 December 2026');
  const saved=run(changeMobile(s,'919000000000'),'review','confirm');
  assert.equal(saved.orders[0].mobile,'919000000000');
  assert.equal(saved.orders[0].notes,'festival buttons');
  assert.equal(saved.orders[0].dueDate,'2026-12-20');
  assert.deepEqual(approved(saved),[]);
  assert.equal(step(saved,'Repeat Mira’s preferred kurta').draft,null);
  const pin=run(saved,'Remember this fit','confirm');
  const draft=step(restore(pin),'Repeat Mira’s preferred kurta').draft;
  assert.deepEqual(draft.measurements,saved.orders[0].measurements);
  assert.equal(draft.mobile,undefined);
  assert.equal(draft.notes,'');
  assert.equal(draft.dueDate,'');
  assert.equal(draft.orderId,null);
  assert.equal(draft.basis,'finished');
  assert.equal(draft.customer,'Mira');
});

test('approval needs a selected finished version, matching wearer and separate affirmative turn',()=>{
  const base=ravi();
  const pending=step(base,'Remember this fit');
  assert.equal(pending.memory.kind,'approve');
  assert.deepEqual(approved(pending),[]);
  for(const response of ['cancel','yes','confirm?','confirm and save']) {
    assert.deepEqual(approved(step(pending,response)),[],response);
  }
  assert.deepEqual(approved(step(pending,'confirm',{now:'2026-12-13T08:03:00.000Z'})),[]);
  assert.deepEqual(approved(run(base,'Meera ko ye fitting perfect hai, yaad rakhna','confirm')),[]);
  assert.deepEqual(approved(run(createInitialState(),'remember this fit','confirm')),[]);
  const body=run(createInitialState(),'New kurta for Mira, length 39, chest 37, waist 34, shoulder 16, sleeve 21',
    'basis body','review','confirm');
  assert.equal(body.orders[0].basis,'body');
  assert.deepEqual(approved(run(body,'remember this fit','confirm')),[]);
  const approvedOnce=step(pending,'confirm');
  assert.equal(approved(approvedOnce).length,1);
  assert.deepEqual(approvedOnce.orders,base.orders);
  const renamed=run(approvedOnce,'Remember this fit as blue Diwali','confirm');
  assert.equal(approved(renamed).length,1);
  assert.equal(approved(renamed)[0].label,'blue Diwali');
});

test('Hindi and mixed-script commands find the same approved garment and apply one edit',()=>{
  const hi=(s,text)=>step(s,text,{language:'hi'});
  const pending=hi(ravi(),'रवि को ये फिटिंग परफेक्ट है, याद रखना');
  const pin=hi(pending,'पक्का');
  assert.equal(approved(pin)[0].customer,'Ravi');
  const match=hi(pin,'रवि का पसंद वाला कुर्ता दिखाओ');
  assert.deepEqual(match.memory.ref,first);
  assert.deepEqual(hi(match,'इसी फिट में बनाओ').draft.measurements,pin.orders[0].measurements);
  const next=hi(match,'वही फिटिंग रखो, लंबाई एक इंच बढ़ा दो, सफेद रंग में');
  assert.equal(next.draft.notes,'सफेद रंग');
  assert.deepEqual(next.draft.measurements,{...pin.orders[0].measurements,length:41});
  assert.equal(hi(pin,'रवि का एक और कुर्ता, पिछली पसंद वाली फिटिंग').draft.copiedFrom.version,1);
  assert.equal(run(ravi(),'Ravi ko ye fitting perfect hai, yaad rakhna','confirm').approvedFits.length,1);
});

test('same job number with two approved versions requires disambiguation and preserves a requested edit',()=>{
  const both=run(revised(),'Remember this fit as red Holi','confirm');
  assert.equal(approved(both).length,2);
  const ask=step(both,'Repeat Ravi’s preferred kurta, length one inch longer');
  assert.equal(ask.memory.kind,'choices');
  assert.equal(ask.draft,null);
  const again=step(ask,'N001');
  assert.equal(again.memory.kind,'choices');
  assert.equal(again.draft,null);
  const index=ask.memory.refs.findIndex(f=>f.version===1);
  assert.notEqual(index,-1);
  const selected=step(again,String(index+1));
  assert.equal(selected.draft.copiedFrom.version,1);
  assert.equal(selected.draft.measurements.length,41);
  assert.equal(selected.draft.measurements.sleeve,22.5);
  assert.equal(step(both,'Repeat Ravi’s blue Diwali kurta').draft.copiedFrom.version,1);
  assert.equal(step(both,'Repeat Ravi’s red Holi kurta').draft.copiedFrom.version,2);
  assert.equal(step(both,'Repeat Ravi’s preferred sari').draft,null);
});

test('forget removes only the selected approval, never alters the work slip',()=>{
  const both=run(revised(),'Remember this fit as red Holi','confirm');
  const request=run(both,'Show Ravi’s blue Diwali kurta','Forget this fit');
  assert.equal(request.memory.kind,'remove');
  assert.equal(approved(request).length,2);
  assert.deepEqual(approved(step(request,'cancel')),approved(both));
  const removed=step(request,'confirm');
  assert.deepEqual(approved(removed).map(f=>f.version),[2]);
  assert.deepEqual(removed.orders,both.orders);
  assert.deepEqual(approved(restore(removed)),approved(removed));
});

test('a bad tag, missing source, duplicate pin or invalid timestamp cannot survive restore',()=>{
  const s=tagged();
  const original=s.approvedFits[0];
  for(const label of ['<tag>','a'.repeat(81),'customer 9876543210','bad\nline']) {
    assert.throws(()=>restore({...s,approvedFits:[{...original,label}]}),label);
  }
  for(const label of ['<tag>','a'.repeat(81),'customer 9876543210']) {
    assert.deepEqual(approved(run(ravi(),'Remember this fit as '+label,'confirm')),[],label);
  }
  for(const corrupt of [{version:0},{version:2},{version:'1'},{id:'N999'},{id:'N002'},{at:'yesterday'},{extra:true}]) {
    assert.throws(()=>restore({...s,approvedFits:[{...original,...corrupt}]}));
  }
  assert.throws(()=>restore({...s,approvedFits:[original,original]}));
  for(const load of [restore,reload]) {
    assert.deepEqual(approved(load(s)),approved(s));
    assert.deepEqual(approved(load(practice())),[]);
    const interrupted=load(step(ravi(),'Remember this fit'));
    assert.deepEqual(approved(step(interrupted,'confirm')),[]);
    const interruptedRemoval=load(step(s,'Forget this fit'));
    assert.deepEqual(approved(step(interruptedRemoval,'confirm')),approved(s));
  }
});

test('a request to repeat cannot replace a live draft or apply just part of an unclear edit',()=>{
  const s=tagged();
  const draft=step(s,'new kurta for Asha, chest 35');
  assert.equal(draft.draft.customer,'Asha');
  for(const text of ['Repeat Ravi’s preferred kurta','Show preferred fits','Forget this fit','Remember this fit']) {
    const result=step(draft,text);
    assert.deepEqual(result.draft,draft.draft,text);
    assert.deepEqual(approved(result),approved(s),text);
  }
  const found=step(s,'Show Ravi’s preferred kurta');
  for(const text of ['Same fitting rakho, sleeve 22 or 23, white colour mein',
    'Same fitting rakho, make it a little longer','Same fitting rakho, length 60 cm',
    'Repeat Ravi’s preferred kurta, length or chest 39']) {
    const result=step(found,text);
    assert.equal(result.draft,null,text);
    assert.deepEqual(result.orders,s.orders,text);
  }
});

test('Hindi quarter and half readings remain distinct and a bad 122-inch sleeve is rejected',()=>{
  for(const [input,value] of [['आस्तीन सवा बाईस इंच।',22.25],['आस्तीन सवा बाईस।',22.25],['आस्तीन साढ़े बाईस इंच।',22.5],['आस्तीन 22.5 इंच।',22.5]]){
    const s=step(createInitialState(),input);
    assert.equal(s.draft.measurements.sleeve,value);
  }
  const prior=step(tagged(),'Repeat Ravi’s preferred kurta');
  const tooLarge=step(prior,'आस्तीन 122 इंच।');
  assert.deepEqual(tooLarge.draft.measurements,prior.draft.measurements);
  assert.equal(tooLarge.pendingConfirmation,false);
  for(const phrase of ['Sleeve 1/4 inch shorter.','Sleeve a quarter inch shorter.']){
    assert.equal(step(prior,phrase).draft.measurements.sleeve,22.25);
  }
});
