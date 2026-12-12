import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processCommand, seedDemoState, parseInspection, createInitialState } from '../public/core.mjs';

const now = '2026-12-13T03:00:00.000Z';
const step = (state, text) => processCommand(state, text, { now, source: 'voice' });
const run = (state, ...commands) => commands.reduce(step, state);
const repeat = () => step(seedDemoState(now), 'repeat order one');

for (const phrase of ['increase chest 40', 'add chest 40', 'chest increase 40', 'सीना 40 बढ़ा दो']) {
  test('a possibly missing “to” never turns 38 into 78 silently: ' + phrase, () => {
    const base = step(repeat(), 'review');
    const held = step(base, phrase);
    assert.deepEqual(held.pendingCheck, { key: 'chest', before: 38, proposed: 78 });
    assert.equal(held.pendingConfirmation, false);
    assert.deepEqual(held.draft, base.draft);
    const blocked = run(held, 'yes', 'review', 'confirm', 'confirm', 'waist 40', 'add two', 'chest 40 cm');
    assert.deepEqual(blocked.draft, base.draft);
    assert.deepEqual(blocked.orders, base.orders);
    assert.equal(blocked.pendingField, 'chest');
    assert.equal(blocked.pendingConfirmation, false);
    const resolved = step(blocked, 'चालीस इंच');
    assert.equal(resolved.pendingCheck, null);
    assert.equal(resolved.draft.measurements.chest, 40);
    assert.equal(resolved.audit.at(-1).detail.restated, 'chest');
    assert.equal(resolved.pendingConfirmation, false);
    const saved = run(resolved, 'review', 'confirm');
    assert.equal(saved.orders[2].measurements.chest, 40);
    assert.deepEqual(saved.orders[0], base.orders[0]);
  });
}

test('a genuine large change can be restated and corrected without imposing body-size rules', () => {
  const base = repeat();
  const held = step(base, 'chest 83');
  assert.equal(held.draft.measurements.chest, 38);
  const corrected = step(held, '46');
  assert.equal(corrected.pendingCheck.proposed, 46);
  assert.deepEqual(corrected.draft, base.draft);
  const accepted = step(corrected, 'chest forty-six inches');
  assert.equal(accepted.draft.measurements.chest, 46);
  assert.deepEqual(step(accepted, 'undo').draft, base.draft);
  const fresh = step(createInitialState(), 'new kurta for Sam, chest 46');
  assert.equal(fresh.draft.measurements.chest, 46);
});

test('large relative changes, possible reversals and unexpectedly tiny measurements are held', () => {
  for (const phrase of ['shoulder 71', 'chest 3', 'sleeve minus 20', 'shoulder 21', 'decrease waist by 7']) {
    const base = repeat();
    const held = step(base, phrase);
    assert.ok(held.pendingCheck, phrase);
    assert.deepEqual(held.draft, base.draft);
    for (const cancel of ['keep previous', 'पहले जैसा रखो']) {
      const reset = step(held, cancel);
      assert.equal(reset.pendingCheck, null);
      assert.deepEqual(reset.draft, base.draft);
      assert.equal(reset.pendingConfirmation, false);
    }
  }
});

test('a held batch applies none of its values automatically and identifies the field to recheck', () => {
  const base = repeat();
  const held = step(base, 'length 41 chest 83 sleeve 22');
  assert.deepEqual(held.draft, base.draft);
  assert.equal(held.pendingCheck.multiple, true);
  assert.match(held.message, /other fields separately/);
  const result = step(held, 'chest 39');
  assert.deepEqual(result.draft.measurements, { ...base.draft.measurements, chest: 39 });
});

test('an unresolved field blocks confirmation even when the original draft was complete', () => {
  const base = repeat();
  const unclear = run(base, 'sleeve 22 or 23', 'review', 'confirm');
  assert.deepEqual(unclear.orders, base.orders);
  assert.equal(unclear.pendingField, 'sleeve');
  const saved = run(unclear, 'sleeve 22 and 1/4', 'review', 'confirm');
  assert.equal(saved.orders[2].measurements.sleeve, 22.25);
  const abandoned = step(unclear, 'discard draft');
  assert.equal(abandoned.pendingCheck, null);
  assert.equal(abandoned.draft, null);
});

test('an outlier after opening a saved slip does not start an alteration until restated', () => {
  const held = run(seedDemoState(now), 'show Ravi', 'waist 63');
  assert.equal(held.draft, null);
  const changed = step(held, 'waist 36.25');
  assert.equal(changed.draft.measurements.waist, 36.25);
  assert.equal(changed.draft.orderId, 'N001');
  const other = step(held, 'show Asha');
  assert.equal(other.pendingCheck, null);
  assert.equal(other.selectedOrderId, 'N002');
});

test('a named second-turn correction replaces the previous adjustment once', () => {
  for (const answer of ['actually sleeve a quarter shorter', 'नहीं, आस्तीन चौथाई इंच कम']) {
    const corrected = run(repeat(), 'sleeve half an inch shorter', answer);
    assert.equal(corrected.draft.measurements.sleeve, 22.25, answer);
    assert.deepEqual(step(corrected, 'undo').draft, repeat().draft);
  }
});

test('common local and spoken requests for a shorter sleeve use one field', () => {
  for (const phrase of ['sleeve length 22 and 1/4', 'आस्तीन की लंबाई चौथाई इंच कम कर दो',
    'baju chauthai inch kam kar do', 'बाजू पाव इंच कम', 'बाँह चौथाई इंच कम',
    'please make the sleeve one fourth of an inch shorter', 'sleeve 22 point two five']) {
    const changed = step(repeat(), phrase);
    assert.deepEqual(changed.draft.measurements, { ...repeat().draft.measurements, sleeve: 22.25 }, phrase);
  }
});

test('inspection accepts a bare reading or the matching spoken field, including natural quarters', () => {
  for (const reading of ['22.25', '22.25″', '22.25 in', '22.25inches', '22¼', '22 ¼', '22 1/4',
    'twenty two and one quarter', 'twenty two point two five', '22 inches and a quarter',
    '22 point 2 5', 'sleeve length 22 and 1/4', 'sleeve 22 and ¼', 'the sleeve is 22.25 inches.',
    'सवा बाईस', 'आस्तीन की लंबाई सवा बाईस इंच है।', 'बाजू 22 और एक चौथाई', 'बाजू २२ पॉइंट दो पांच',
    'aastin sawa baais inch', 'आस्तीन 22.25 इंच', 22.25]) {
    assert.deepEqual(parseInspection(reading, 'sleeve'), { value: 22.25 }, String(reading));
  }
  for (const [reading, key, value] of [['chest 38', 'chest', 38], ['सीना अड़तीस', 'chest', 38],
    ['कमर छत्तीस', 'waist', 36], ['shoulder width 17', 'shoulder', 17],
    ['length forty', 'length', 40], ['साढ़े बाईस', 'sleeve', 22.5], ['बाजू 22 और तीन चौथाई', 'sleeve', 22.75]]) {
    assert.deepEqual(parseInspection(reading, key), { value });
  }
});

test('inspection rejects relative edits, multiple readings, unsupported units, side and wrong-field answers', () => {
  for (const reading of ['chest 22', 'length 22', 'waist 22', 'सीना 22', 'दायाँ बाजू 22', 'left sleeve 22',
    'sleeve 22 sleeve 22', 'sleeve 22 chest 40', 'sleeve 22 or 23', '22.25 to 22.5', '22.5 and 23',
    'सवा बाईस या तेईस', 'sleeve minus 1', 'sleeve two longer', 'more 2', 'by 2', '22-24', '22, 24',
    'sleeve half inch shorter', '2 इंच कम', 'sleeve 22, actually 23', '22 maybe', 'sleeve 22 and save',
    '22.5 cm', '22 mm', '22 ft', '22 feet', '22 सेमी', '22 metres', '22 percent', '+2', '-2', 0, 0.75,
    100.25, 22.125, "22.2499999999999999999999", null, [], {}, ' ', 'confirm', 'save', 'N001', 'read back']) {
    assert.ok(parseInspection(reading, 'sleeve').error, String(reading));
  }
  assert.ok(parseInspection('22', 'neck').error);
  assert.ok(parseInspection('22', 'dueDate').error);
});

test('reload keeps a held measurement unresolved and never restores an approval or a proposed value', async () => {
  const { parseStoredBook } = await import('../public/backup.mjs');
  const held=step(repeat(),'increase chest 40');
  const {state}=parseStoredBook(JSON.stringify({state:held}));
  assert.deepEqual(state.pendingCheck,{key:'chest',before:38,proposed:null});
  assert.equal(run(state,'review','confirm').orders.length,2);
  assert.equal(step(state,'78').draft.measurements.chest,38);
  assert.equal(run(state,'40','review','confirm').orders[2].measurements.chest,40);
});
