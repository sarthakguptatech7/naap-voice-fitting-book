import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GARMENTS, fieldsFor, FIELD_ALIASES } from '../public/garments.mjs';
import { createInitialState, seedDemoState, measurementKey, parseInspection, processCommand } from '../public/core.mjs';
import { deskCommand, nextReading, listOrders } from '../public/workday.mjs';

const context = { source: 'voice', now: '2026-12-13T05:30:00Z' };
const say = (state, text, asked = null) => deskCommand(state, text, asked, context);
const run = (state, ...turns) => turns.reduce((s, t) => say(s, t), state);
const controls = (s, key) => processCommand(s, 'garment ' + key, { ...context, source:'controls' });
const sari = 'new sari for Ravi, length 216, width 44, waist 34, drop 41 and pallu 32.5';
const sizes = { length:216, width:44, waist:34, drop:41, pallu:32.5 };

test('every garment can start from its spoken aliases and both display names', () => {
  for (const { key, label, hi, aliases } of GARMENTS) {
    for (const name of new Set([label,hi,...aliases])) {
      const phrase = 'new ' + name + ' for Ravi';
      const s = say(createInitialState(), phrase);
      assert.equal(s.draft?.garment, key, phrase);
      assert.equal(s.draft.customer, 'Ravi', phrase);
      assert.deepEqual(s.draft.measurements, {});
      assert.equal(s.lastTranscript, phrase);
    }
    assert.equal(say(createInitialState(), 'रवि के लिए नई ' + hi).draft?.garment, key, hi);
  }
});

test('every template accepts its own measurement keys and both spoken label sets, then saves and repeats', () => {
  for (const {key} of GARMENTS) {
    const selected = controls(createInitialState(), key);
    const state = say(selected, 'customer Ravi');
    assert.equal(state.draft?.garment, key);
    const fields = fieldsFor(key);
    const expected = Object.fromEntries(fields.map((f,i) => [f.key, i + 16.5]));
    for (const word of ['key', 'label', 'hi']) {
      const turn = fields.map(f => f[word] + ' ' + expected[f.key]).join(', ');
      const draft = say(state, turn);
      assert.deepEqual(draft.draft?.measurements, expected, key + ' · ' + turn);
      assert.equal(nextReading(draft), null);
      if (word !== 'label') continue;
      const reviewed = say(draft, 'read back');
      assert.ok(reviewed.pendingConfirmation, key);
      assert.equal(reviewed.orders.length, 0);
      const saved = say(reviewed, 'confirm');
      assert.equal(saved.orders[0].garment, key);
      assert.equal(saved.orders[0].versions[0].garment, key);
      assert.deepEqual(saved.orders[0].measurements, expected);
      const copy = say(saved, 'repeat this order');
      assert.equal(copy.draft.garment, key);
      assert.deepEqual(copy.draft.measurements, expected);
      assert.deepEqual(copy.orders, saved.orders);
    }
    for (const f of fields) {
      for (const alias of FIELD_ALIASES[f.key] ?? []) {
        assert.equal(measurementKey(alias, key), f.key, key + ' · ' + alias);
        assert.deepEqual(parseInspection(alias + ' 22.5',f.key,key), {value:22.5}, alias);
      }
    }
  }
});

test('sari creation, pallu, drop and fabric width remain separate across scripts and label order', () => {
  for (const text of [
    sari,
    'Ravi ke liye nayi saree, sari ki lambai do sau solah, chaudai chawalis, kamar chauntis, drop 41, pallu saade battis',
    'New saree for Ravi, two hundred and sixteen length, 44 width, 34 waist, 41 drop, 32.5 pallu',
    'रवि की नई साड़ी बनानी है। लंबाई दो सौ सोलह, चौड़ाई चौवालीस, कमर चौंतीस, पहनने की लंबाई इकतालीस और पल्लू की लंबाई साढ़े बत्तीस',
    'नई साड़ी रवि के लिए, २१६ लंबाई, ४४ चौड़ाई, ३४ कमर, ४१ ड्रॉप, ३२.५ पल्लू'
  ]) {
    const s = say(createInitialState(), text);
    assert.equal(s.draft?.garment, 'sari', text);
    assert.equal(s.draft.customer, text.includes('रवि') ? 'रवि' : 'Ravi');
    assert.deepEqual(s.draft.measurements, sizes);
  }
  const named = say(createInitialState(), 'customer Ravi');
  const s = say(named, 'new sari');
  assert.equal(s.draft.garment, 'sari');
  assert.equal(s.draft.customer, 'Ravi');
  assert.equal(say(s, '216', 'length').draft.measurements.length, 216);
});

test('pants, jeans, blouse and T-shirt use separate templates and guided answers', () => {
  const pants = say(createInitialState(), 'new pants for Asha waist 32 hip 38 length 40');
  assert.deepEqual(pants.draft.measurements, {waist:32,hip:38,length:40});
  assert.equal(nextReading(pants).key,'thigh');
  const complete = run(say(pants,'22','thigh'), 'ghutna 16 andar ki lambai 30 mohri 14', 'review', 'confirm');
  assert.deepEqual(complete.orders[0].measurements, {waist:32,hip:38,length:40,thigh:22,knee:16,inseam:30,bottom:14});
  const jeans = say(complete, 'new jeans for Asha, rise 11, inseam 30, length 40');
  assert.deepEqual(jeans.draft.measurements, {rise:11, inseam:30, length:40});
  const tee = say(complete, 'new T shirt for Asha chest 39 shoulders 18 length 27 sleeve 9');
  assert.equal(tee.draft.garment, 'tshirt');
  assert.equal(nextReading(tee), null);
  const blouse = say(complete, 'new saree blouse for Ravi, chest 34, front neck 7, back neck 9');
  assert.deepEqual(blouse.draft.measurements, {bust:34,frontNeck:7,backNeck:9});
  const corrected = run(blouse, 'front neck 8', 'sorry, 7.25');
  assert.deepEqual(corrected.draft.measurements, {bust:34,frontNeck:7.25,backNeck:9});
  assert.deepEqual(say(corrected,'undo').draft,blouse.draft);
});

test('unsupported measurements, mixed orders and unsafe unit guesses never change the draft', () => {
  for (const text of ['new sari for Ravi chest 38', 'new kurta for Ravi pants length 42',
    'new sari for Ravi width 5.5 metres', 'new sari for Ravi length 5.5 metres or 6 metres', 'new sari for Ravi length 401', 'new sari for Ravi width 216',
    'new sari for Ravi length 216 or 220', 'new jeans for Ravi sleeve 10', 'new shirt for Ravi inseam 30',
    'new sari for Ravi and new shirt for Meera', 'new sari for']) {
    assert.equal(say(createInitialState(), text).draft, null, text);
  }
  const state = run(createInitialState(), sari, 'read back');
  for (const command of ['new jeans', 'garment kurta', 'shirt', 'chest 36', 'new shirt for Ravi', 'new sari for Meera']) {
    const result = say(state,command);
    assert.deepEqual(result.draft,state.draft,command);
    assert.equal(result.pendingConfirmation,false);
    assert.deepEqual(result.orders,[]);
  }
  assert.ok(parseInspection(216,'length','kurta').error);
  assert.deepEqual(parseInspection('two hundred sixteen','length','sari'), {value:216});
  assert.ok(parseInspection('216','width','sari').error);
});

test('the confirmed garment picker clears measurements, keeps job details and supports undo', () => {
  const original = run(createInitialState(), sari, 'due tomorrow','note Red cotton', 'basis finished', 'review');
  const next = controls(original, 'dhoti');
  assert.deepEqual(next.draft, {...original.draft,garment:'dhoti',measurements:{}});
  assert.equal(next.pendingConfirmation,false);
  assert.deepEqual(say(next,'undo').draft,original.draft);
  const saved = say(original,'confirm');
  for (const state of [saved, say(saved,'repeat this order'), say(saved, 'alter this order')]) {
    assert.deepEqual(controls(state,'shirt').draft,state.draft);
    assert.deepEqual(controls(state,'shirt').orders,saved.orders);
  }
});

test('same-customer searches, repeat and alterations are scoped to the named garment', () => {
  const book = run(seedDemoState(context.now),sari,'review','confirm');
  assert.equal(say(book,'show Ravi').selectedOrderId,null);
  assert.equal(run(book,'show Ravi','saree').selectedOrderId,'N003');
  assert.equal(say(book,'show Ravi kurta').selectedOrderId,'N001');
  assert.equal(say(book,'Ravi की साड़ी दिखाओ').selectedOrderId,'N003');
  assert.equal(say(book,'new kurta from order N003').draft,null);
  assert.equal(say(book,'repeat sari from order N001').draft,null);
  assert.equal(say(book,'repeat sari for Ravi').draft.copiedFrom.orderId,'N003');
  assert.equal(say(book,'Ravi ke pichhle naap se nayi saree').draft.garment,'sari');
  assert.deepEqual(listOrders(book.orders, {query:'saree'}).map(o=>o.id),['N003']);
  const updated = run(book,'edit Ravi sari','length 218','review','confirm');
  assert.deepEqual(updated.orders.slice(0,2),book.orders.slice(0,2));
  assert.deepEqual(updated.orders[2].versions.map(v=>[v.garment,v.measurements.length]), [['sari',216],['sari',218]]);
});
