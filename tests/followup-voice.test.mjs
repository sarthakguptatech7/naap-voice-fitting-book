import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, seedDemoState } from '../public/core.mjs';
import { deskCommand, nextReading } from '../public/workday.mjs';
import { fitAttempt } from '../public/interpret.mjs';
import { GARMENTS } from '../public/garments.mjs';

const context={source:'voice',now:new Date('2026-12-13T05:30:00Z')};
const say=(s,text,asked=null)=>deskCommand(s,text,asked,context);
const fresh=text=>say(createInitialState(),text);
const partial=fresh('new kurta for Ravi chest 38 waist 36 shoulder 17 sleeve 23');
const base=partial.draft.measurements;

test('field-only turns ask a concise question, then handle an echoed spoken answer locally',()=>{
  for(const prompt of ['length only', 'length', 'Only length.', 'Length is.', 'length?', 'only length is left',
      'लंबाई ही', 'सिर्फ लंबाई।', 'लेंथ ओनली', 'lambai bas', 'बस लंबाई बाकी है।']){
    const plan=fitAttempt(partial,prompt,null,context);
    assert.equal(plan.text,undefined,prompt);
    const q=plan.result;
    assert.equal(q.message,'What is the length in inches?',prompt);
    assert.equal(q.pendingField,'length');
    assert.equal(q.pendingConfirmation,false);
    assert.equal(q.lastTranscript,prompt);
    assert.deepEqual(q.draft,partial.draft);
    const answer=fitAttempt(q,'10, 10 only',null,context);
    assert.equal(answer.text,undefined);
    assert.deepEqual(answer.result.draft.measurements,{...base,length:10});
    assert.equal(answer.result.lastTranscript,'10, 10 only');
    assert.equal(answer.result.pendingField,null);
    assert.deepEqual(say(answer.result,'undo').draft,partial.draft);
    assert.equal(answer.result.orders.length,0);
  }
});

test('one remaining measurement accepts exact numeric replies without UI focus or a name',()=>{
  for(const text of ['10','10 only','10 only.','10 10 only','10,10','10. 10 only','10, 10, 10', 'ten, ten inches only',
    '10, ten only', 'बस दस ही।','दस, दस ही है','१०, १० ओनली।','10, 10 ही', 'ten ten', 'दस दस', '10 10 inches only']) {
    const result=say(partial,text);
    assert.deepEqual(result.draft.measurements,{...base,length:10},text);
    assert.equal(result.lastTranscript,text);
  }
  const unnamed=fresh('chest 38 waist 36 shoulder 17 sleeve 23');
  assert.equal(say(unnamed,'10, 10 only').draft.measurements.length,10);
  for(const text of ['10.5, 10.5 only','10½ 10½','साढ़े दस, साढ़े दस ही', 'ten and a half, 10.5']) {
    assert.equal(say(partial,text).draft.measurements.length,10.5,text);
  }
});

test('a named question beats the displayed prompt and only its answer applies',()=>{
  const s=fresh('new kurta for Ravi');
  assert.equal(nextReading(s).key,'length');
  const q=say(s,'sleeve length only','length');
  assert.equal(q.pendingField,'sleeve');
  assert.deepEqual(say(q,'10, 10 only','length').draft.measurements,{sleeve:10});
  assert.deepEqual(say(s,'10, 10 only','length').draft.measurements,{length:10});
  assert.deepEqual(say(s,'10, 10 only').draft.measurements,{});
  assert.deepEqual(say(s,'10, 10 only','waist').draft.measurements,{});
  assert.deepEqual(say(partial,'10, 10 only','waist').draft.measurements,base);
  assert.deepEqual(say(fresh('length only'),'10, 10 only').draft.measurements,{length:10});
  assert.equal(fresh('10, 10 only').draft,null);
  const unclear=say(q,'10 or 12');
  assert.equal(unclear.pendingField,'sleeve');
  assert.deepEqual(say(unclear,'10 only').draft.measurements,{sleeve:10});
  assert.deepEqual(say(s,'length 10, 10 only').draft.measurements,{length:10});
});

test('uncertainty, conflicting values, different units and invalid fractions do not write a measurement',()=>{
  for(const q of [partial,say(partial,'length only')]) for(const text of [
    '10, 11 only', '10 11','10, 10, 11','ten or ten','दस या ग्यारह','10.10','10-10','10, 10 cm','10?','10, 10 only?',
    'about 10 only','ten and','ten centimetres','10,10.5','10 10 11','10 and 10','0 only', 'minus 10','-10','400 only', '10.4, 10.4']) {
    assert.deepEqual(say(q,text).draft.measurements,base,text);
  }
});

test('a saved job, copied order, held correction and review cannot be overridden by repeated numbers',()=>{
  const saved=say(seedDemoState(context.now),'show Ravi');
  assert.equal(say(saved,'10, 10 only').draft,null);
  const repeat=say(saved,'repeat this order');
  const review=say(repeat,'review');
  const held=say(repeat,'chest 83');
  assert.equal(held.pendingCheck.key,'chest');
  for(const s of [repeat,review,held]) {
    const next=say(s,'10, 10 only','length');
    assert.deepEqual(next.draft,s.draft);
    assert.deepEqual(next.orders,s.orders);
    assert.deepEqual(next.pendingCheck,s.pendingCheck);
  }
  const pending=say(repeat,'sleeve only');
  assert.equal(pending.pendingCheck.key,'sleeve');
  const change=say(pending,'10, 10 only');
  assert.deepEqual(change.draft,repeat.draft);
  assert.equal(change.pendingCheck.proposed,10);
});

test('all garment labels guide the next reply to the selected measurement',()=>{
  const blank=fresh('new kurta for Ravi');
  for(const g of GARMENTS) for(const f of g.fields) {
    const s={...blank,draft:{...blank.draft,garment:g.key}};
    for(const text of [f.label+' only',f.hi+' ही']){
      const q=say(s,text);
      assert.equal(q.pendingField,f.key,g.key+' '+text);
      assert.deepEqual(say(q,'10, 10 only').draft.measurements,{[f.key]:10},g.key+' '+text);
    }
  }
});
