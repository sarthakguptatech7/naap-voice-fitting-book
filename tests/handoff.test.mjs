import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialState,processCommand,seedDemoState} from '../public/core.mjs';
import {beginTrial,trackTrial} from '../public/trial.mjs';
import {shareText,describeFit,referenceFit} from '../public/slip.mjs';
import {parseStoredBook} from '../public/backup.mjs';
const now = '2026-12-12T09:30:00.000Z';
const entry=(state,text)=>processCommand(state,text,{source:'voice',now});
const step=(state,...commands)=>commands.reduce(entry,state);

test('Hindi review and handoff include the new note, unit and fraction without copying an earlier note or other customers',()=>{
  const sample=seedDemoState(now);
  const proposal=step(sample,'repeat Ravi','तैयार कुर्ते का नाप','आस्तीन आधा इंच कम, नहीं सिर्फ एक चौथाई इंच कम','नोट नीले बटन लगाएँ','नाप सुनाओ');
  const review=describeFit(proposal.draft,referenceFit(proposal.draft,proposal.orders),'hi');
  assert.match(review,/नीले बटन लगाएँ/);
  assert.match(review,/N001.*22 और आधा से 22 और एक चौथाई इंच/);
  assert.match(review,/तैयार कुर्ते का नाप/);
  assert.throws(()=>shareText(proposal.draft,'hi'));
  const saved=entry(proposal,'पक्का');
  const reloaded=parseStoredBook(JSON.stringify({state:saved}));
  assert.equal(reloaded.practiceBook,true);
  const job=reloaded.state.orders[2];
  const slip=shareText(job,'hi',reloaded.practiceBook);
  assert.match(slip,/अभ्यास की पर्ची/);
  assert.match(slip,/N003 · v1/);
  assert.match(slip,/22¼″/);
  assert.match(slip,/नीले बटन लगाएँ/);
  assert.doesNotMatch(slip,/Asha|N001|22½|blue cotton/);
  assert.equal(referenceFit(job,reloaded.state.orders).measurements.sleeve,22.5);
});

test('a later revision compares to its own previous slip while a repeat still references its exact source',()=>{
  const s=step(seedDemoState(now),'repeat order one','sleeve 22.25','review','confirm','edit order N003','sleeve 24','review','confirm');
  const item=s.orders[2];
  const base=referenceFit(item,s.orders);
  assert.equal(base.orderId,'N003');
  assert.equal(base.measurements.sleeve,22.25);
  assert.equal(item.copiedFrom.orderId,'N001');
  assert.equal(item.copiedFrom.measurements.sleeve,22.5);
  const text=shareText(item,'en',true);
  assert.match(text,/N003 · v2/); assert.match(text,/Sleeve  24″/);
  assert.doesNotMatch(text,/22¼|22½/);
});

test('timed practice evaluates the requested field, counts all input types and stops at the first confirmation',()=>{
  let book=seedDemoState(now);
  const trial=beginTrial(book,'chest',0.5,500);
  const inputs=[['repeat order one','voice'],['chest 80 cm','voice'],['chest 38.5','text'],['review','controls'],['confirm','voice']];
  for(const [text,source] of inputs) {
    book=processCommand(book,text,{source,now});
    trackTrial(trial,book,source,13100);
  }
  assert.equal(trial.result.matched,true);
  assert.equal(trial.result.seconds,12.6);
  assert.equal(trial.clarifications,1);
  assert.deepEqual(trial.inputs,{voice:3,text:1,controls:1});
  trackTrial(trial,entry(book,'show order one'),'controls',20000);
  assert.equal(trial.inputs.controls,1);
  assert.equal(trial.result.seconds,12.6);
});

test('the right number applied to the original garment fails the practice task',()=>{
  const sample=seedDemoState(now);
  const trial=beginTrial(sample,'sleeve',-0.25,0);
  const saved=step(sample,'edit order one','sleeve 22.25','review','confirm');
  trackTrial(trial,saved,'text',5000);
  assert.equal(trial.result.matched,false);
  assert.equal(trial.result.checks.value,true);
  assert.equal(trial.result.checks.source,false);
  assert.equal(trial.result.checks.separate,false);
  assert.equal(beginTrial(createInitialState(),'length',-0.5,0),null);
});

test('an extra field change fails even with the right customer, source and sleeve',()=>{
  const sample=seedDemoState(now);
  const trial=beginTrial(sample,'sleeve',-0.25,0);
  const saved=step(sample,'repeat Ravi','sleeve 22.25 length 41','read back','save');
  trackTrial(trial,saved,'text',6000);
  assert.equal(trial.result.matched,false);
  assert.equal(trial.result.checks.rest,false);
});
