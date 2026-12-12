import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { qrPath } from '../public/qr.mjs';

const url='https://naap-fitting-book.sarthakgupta496399.chatgpt.site/?practice=1';
const longMessage=Array.from({length:230},(_,i)=>String.fromCharCode(32+(i*37)%95)).join('');

// Render each closed SVG strip to a row of modules. These reference symbols
// were independently scanned with ZBar and matched their full ASCII inputs.
function render({path,size}) {
  const pixels=Buffer.alloc(size*size);
  const strips=[...path.matchAll(/M(\d+) (\d+)h(\d+)v1H(\d+)z/g)];
  assert.equal(strips.map(m=>m[0]).join(''),path);
  for (const strip of strips) {
    const [x,y,w,left]=strip.slice(1).map(Number);
    assert.equal(left,x);
    assert.ok(x>=4 && y>=4 && w>0 && x+w<=size-4 && y<size-4);
    const at=x+y*size;
    pixels.fill(1,at,at+w);
  }
  return pixels;
}

test('QR practice and handoff symbols retain their independently scanned matrices',()=>{
  for (const [text,size,hash] of [
    [url,45,'a033e310101af9bdc90dfa432f601b77d105e3d18d3e73f6691f59666f58e619'],
    [url+'#handoff=v1.Xy3-f12d0AN9_4vxWg003.02.20',53,'c27a1fcc0e6a65899a0e8d65ee49a21580ce36b6da3f4eca81c37801dc7d25ba'],
    [longMessage,69,'887944bd4c6dfefa0e347274d0a7a607f3332f527025050aff02aa20d238e0ae']
  ]) {
    const symbol=qrPath(text);
    assert.equal(symbol.size,size);
    assert.equal(createHash('sha256').update(render(symbol)).digest('hex'),hash);
  }
});

test('QR chooses the smallest supported version and leaves four blank modules on each side',()=>{
  const capacity=[14,26,42,62,84,106,122,152,180,213,251,287,331];
  for (let i=0;i<capacity.length;i++) {
    for (const length of [(capacity[i-1]||0)+1,capacity[i]]) {
      const symbol=qrPath('x'.repeat(length));
      assert.equal(symbol.size,29+4*i);
      assert.ok(render(symbol).includes(1));
    }
  }
});

test('QR rejects invalid, unescaped or oversized input instead of silently truncating it',()=>{
  for (const invalid of [null,{},'','\t','x\ny','\u007f','नाप','é']) {
    assert.throws(()=>qrPath(invalid),TypeError);
  }
  assert.throws(()=>qrPath('a'.repeat(332)),RangeError);
  assert.doesNotThrow(()=>qrPath(url+'#'+encodeURIComponent('नाप')));
});

test('QR output contains only numeric path operations, even for arbitrary printable ASCII',()=>{
  const text='"/><script>bad()</script>';
  const symbol=qrPath(text);
  assert.ok(render(symbol).includes(1));
  assert.ok(!symbol.path.includes(text));
  assert.notEqual(symbol.path,qrPath(text+'!').path);
});
