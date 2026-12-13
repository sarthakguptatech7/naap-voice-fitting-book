import test from 'node:test';
import assert from 'node:assert/strict';
import { seedPracticeBook } from '../public/check.mjs';
import { parseStoredBook } from '../public/backup.mjs';
import { bookAttempt, checkAgainstHistory } from '../public/shop.mjs';
import { changeMobile } from '../public/core.mjs';

const now=new Date('2026-12-13T08:00:00.000Z');
const step=(s,raw,options={})=>bookAttempt(s,raw,null,{source:'voice',now,...options}).result;
const run=(s,...args)=>args.reduce((book,txt)=>step(book,txt),s);
const memory=()=>run(seedPracticeBook(now),'Show Ravi','Remember this fit as blue Diwali','Confirm');
const copy=()=>step(memory(),'Repeat Ravi’s preferred kurta');
const restore=s=>checkAgainstHistory(parseStoredBook(JSON.stringify({state:s})).state);
const measurements='new kurta for Ravi, length 40 chest 48 waist 36 shoulder 17 sleeve 22';

test('a near name from synthetic speech needs an independent selection before a repeat',()=>{
  const s=step(memory(),'Repeat Ravees preferred kurta.');
  assert.equal(s.memory.kind,'choices');
  assert.equal(s.draft,null);
  assert.equal(step(s,'confirm').draft,null);
  const draft=step(s,'first one');
  assert.equal(draft.draft.customer,'Ravi');
  assert.equal(draft.draft.copiedFrom.orderId,'N001');
  assert.equal(step(memory(),'Repeat Ravees preferred sari.').draft,null);
  assert.equal(step(memory(),'Repeat Ravina’s preferred kurta').draft,null);
});

test('held jump survives approval words, unrelated questions, bad readings and reload',()=>{
  const a=step(copy(),'Chest forty eight.');
  assert.equal(a.pendingCheck.proposed,48);
  assert.equal(a.draft.measurements.chest,38);
  for(const text of ['read back','confirm','48?','What’s due today?','नहीं 48','44 या 48','mark ready','yes','length 48']){
    const b=step(a,text);
    assert.ok(b.pendingCheck,text);
    assert.equal(b.draft.measurements.chest,38);
    assert.equal(b.orders.length,2);
  }
  assert.ok(restore(a).pendingCheck);
  for(const response of ['38 hi hai','38.','अड़तीस ही है','keep previous','पहले जैसा रखो']) {
    const b=step(a,response);
    assert.equal(b.pendingCheck,null,response);
    assert.equal(b.draft.measurements.chest,38,response);
  }
  const accepted=step(a,'48');
  assert.equal(accepted.draft.measurements.chest,48);
  assert.ok(!accepted.fitHold);
  assert.equal(accepted.pendingConfirmation,false);
  assert.equal(run(accepted,'review','confirm').orders[2].measurements.chest,48);
});

test('preferred readings catch smaller deviations, including cumulative changes and undo',()=>{
  const a=run(copy(),'chest 39','chest 40','chest 41');
  assert.equal(a.fitHold.before,38);
  assert.equal(a.fitHold.value,41);
  assert.equal(step(a,'undo').draft.measurements.chest,40);
  const b=run(a,'review','confirm','yes','41?','38 or 41','sleeve 22','what is due today?');
  assert.equal(b.orders.length,2);
  assert.ok(b.fitHold);
  assert.ok(restore(b).fitHold);
  const c=step(b,'41');
  assert.ok(!c.fitHold);
  assert.ok(restore(c).fitHold);
  assert.ok(step(c,'chest 42').fitHold);
  assert.equal(step(b,'keep previous').draft.measurements.chest,38);
  assert.equal(step(b,'discard draft').draft,null);
  assert.equal(run(c,'review','confirm').orders[2].measurements.chest,41);
});

test('uncertain basis must be resolved on a new fit, and name-only matches cannot fill readings',()=>{
  const fresh=step(memory(),measurements);
  const review=step(fresh,'review');
  assert.equal(review.lastIntent,'askBasis');
  assert.equal(step(review,'confirm').orders.length,2);
  assert.equal(run(review,'body','review','confirm').orders[2].basis,'body');
  const pending=step(review,'finished garment');
  assert.equal(pending.fitHold.key,'chest');
  assert.equal(pending.fitHold.explicit,false);
  assert.ok(step(pending,'keep previous').fitHold);
  const corrected=step(pending,'38 hi hai');
  assert.equal(corrected.draft.measurements.chest,38);
  assert.equal(corrected.draft.measurements.sleeve,22);
  assert.equal(run(corrected,'review','confirm').orders.length,3);
  assert.equal(step(copy(),'basis body').lastIntent,'basisConflict');
  assert.equal(step(copy(),'basis body').draft.basis,'finished');
});

test('check every suspect value without silently replacing the others',()=>{
  const s=run(memory(),measurements.replace('waist 36','waist 45'),'basis finished');
  assert.equal(s.fitHold.key,'chest');
  const n=step(s,'38');
  assert.equal(n.fitHold.key,'waist');
  assert.equal(n.draft.measurements.chest,38);
  assert.equal(step(n,'45').fitHold,undefined);
  assert.equal(step(n,'45').draft.measurements.waist,45);
});

test('a different mobile number or garment cannot supply an implicit preferred fit',()=>{
  let s=memory();
  s.orders[0].mobile=s.orders[0].versions[0].mobile='919000000000';
  const fresh=changeMobile(step(s,measurements),'919000000001');
  assert.ok(!step(fresh,'basis finished').fitHold);
  assert.ok(!run(s,'new shirt for Ravi, chest 48','basis finished').fitHold);
});

test('an approval times out and tags cannot hide a phone number with spaces or Devanagari digits',()=>{
  const s=step(seedPracticeBook(now),'Show Ravi');
  const a=step(s,'remember this fit');
  assert.ok(!step(a,'confirm',{now:new Date(+now+120001)}).approvedFits?.length);
  for(const label of ['Mira 98765 43210','Mira ९८७६५४३२१०']){
    assert.ok(!run(s,'remember this fit as '+label,'confirm').approvedFits?.length);
  }
});

test('all six returned audio transcripts work with one deliberate name choice',()=>{
  const practice=seedPracticeBook(now);practice.selectedOrderId='N001';
  const b=step(practice,'What is due today?');
  assert.deepEqual(b.daily.ids,['N001']);
  const s=run(b,'Remember this fit as Blue Diwali.','Confirm','Repeat Ravees preferred kurta.','first one',
    'Chest forty eight.','38.','Sleeve a quarter inch shorter.','Read back','Confirm');
  assert.equal(s.orders[2].measurements.chest,38);
  assert.equal(s.orders[2].measurements.sleeve,22.25);
  assert.equal(step(restore(s),'Repeat Ravi’s preferred kurta').draft.measurements.sleeve,22.5);
});
