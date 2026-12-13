import {test} from 'node:test';
import assert from 'node:assert/strict';
import {speechTurns, explicitRepeat} from '../public/speech.mjs';

function harness(){
  const turns=[], previews=[], pending=new Map();
  let id=0, interrupted=0;
  const mic=speechTurns({
    onTurn:turn=>turns.push(turn), onPreview:text=>previews.push(text),
    onIncomplete:()=>{interrupted++},
    schedule:(fn,ms)=>{pending.set(++id,{fn,ms}); return id}, cancel:i=>pending.delete(i)
  });
  mic.begin();
  return {mic, turns, previews, get interrupted(){return interrupted},
    emit:(...parts)=>mic.accept({results:parts.map(t=>Object.assign([{transcript:t.replace(/^~/,'')}],{isFinal:!t.startsWith('~')}))}),
    tick:(elapsed=1200)=>{for (const {fn,ms} of [...pending.values()]) if(ms<=elapsed)fn()}
  };
}

test('hold a correction across a pause, finals, a changing interim result and a retransmission',()=>{
  const h=harness();
  h.emit('sleeve half an inch shorter');
  h.mic.speaking();
  h.tick();
  h.emit('sleeve half an inch shorter','~actually');
  h.tick();
  assert.equal(h.turns.length,0);
  h.emit('sleeve half an inch shorter','actually just a quarter');
  h.tick();
  assert.equal(h.turns[0].text,'sleeve half an inch shorter actually just a quarter');
  h.emit('sleeve half an inch shorter','actually just a quarter');
  h.tick();
  assert.equal(h.turns.length,1);
  assert.equal(h.previews.at(-1),'');
});

test('a distinct new occurrence in the same recognizer can be intentional',()=>{
  const h=harness();
  h.emit('आस्तीन आधा इंच कम'); h.tick();
  h.emit('आस्तीन आधा इंच कम','आस्तीन आधा इंच कम'); h.tick();
  assert.equal(h.turns.length,2);
  assert.ok(!h.turns[1].suspect);
  assert.notEqual(h.turns[1].id,h.turns[0].id);
});

test('guard a replay after restart without relying on a timer',()=>{
  const h=harness();
  h.emit('Sleeve half inch shorter.'); h.tick();
  h.mic.end(); h.mic.begin();
  h.emit('sleeve half inch shorter'); h.tick();
  assert.ok(h.turns[1].suspect);
  h.mic.begin(); h.emit('again, sleeve half inch shorter'); h.tick();
  assert.ok(!h.turns[2].suspect);
  assert.equal(explicitRepeat(h.turns[2].text),'sleeve half inch shorter');
  assert.equal(explicitRepeat('दोबारा आस्तीन आधा इंच कम'),'आस्तीन आधा इंच कम');
});

test('cancelled audio and incomplete trailing words never deliver a partial operation',()=>{
  const h=harness();
  h.emit('sleeve 22','~no'); h.mic.end(); h.tick();
  assert.equal(h.interrupted,1);
  h.mic.begin();h.emit('confirm');h.mic.cancel();h.tick();
  assert.equal(h.turns.length,0);
});

test('flush final-only input on a natural end, preserve earlier result indexes',()=>{
  const h=harness();
  h.emit('नाप सुनाओ');h.mic.end();h.tick();
  assert.equal(h.turns[0].text,'नाप सुनाओ');
  h.mic.begin();h.emit('पक्का');h.tick();
  assert.equal(h.turns[1].text,'पक्का');
});

test('a corrected partial replaces the hypothesis while preserving a final prefix',()=>{
  const h=harness();
  h.emit('length 42','~chest 30');h.emit('length 42','chest 38');
  h.tick();
  assert.deepEqual(h.turns.map(t=>t.text),['length 42 chest 38']);
});

test('a speech start with no final result expires the pending change without applying it',()=>{
  const h=harness();
  h.emit('sleeve half inch less');h.mic.speaking();h.tick(9000);
  assert.equal(h.interrupted,1);
  assert.equal(h.mic.pending,false);
  assert.deepEqual(h.turns,[]);
});

test('stale and empty results cannot submit a command while a correction is starting',()=>{
  for(const extra of [[],['~  '],['  ']]) {
    const h=harness();
    h.emit('sleeve 22');
    h.mic.speaking();
    h.emit('sleeve 22',...extra);
    h.tick();
    assert.deepEqual(h.turns,[]);
    assert.equal(h.mic.pending,true);
    h.emit('sleeve 22','actually 23');
    h.tick();
    assert.deepEqual(h.turns.map(t=>t.text),['sleeve 22 actually 23']);
  }
});

test('withdrawing an interim correction cannot turn its prefix into a final command',()=>{
  const h=harness();
  h.emit('waist 30','~no');
  h.emit('waist 30');
  h.mic.end();
  h.tick();
  assert.equal(h.interrupted,1);
  assert.deepEqual(h.turns,[]);
});
