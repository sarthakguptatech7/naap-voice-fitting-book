import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELDS, createInitialState, parseNumber, processCommand, readback, seedDemoState } from '../public/core.mjs';

const NOW = '2026-11-27T22:30:00.000Z'; // Already 28 November in India.
const run = (state, command, source = 'test') => processCommand(state, command, { now: NOW, source });
const full = 'new kurta for Ravi, length 40, chest 38, waist 36, shoulder 17, sleeve 22.5, due 30 November 2026';
const measurements = { length: 40, chest: 38, waist: 36, shoulder: 17, sleeve: 22.5 };
function saved(name = 'Ravi', due = '2026-11-30') {
  let state = run(createInitialState(), `new kurta for ${name}, length 40 chest 38 waist 36 shoulder 17 sleeve 22.5 due ${due}`);
  state = run(state, 'read back');
  return run(state, 'confirm');
}
function freezeDeep(value) {
  Object.freeze(value);
  for (const child of Object.values(value)) if (child && typeof child === 'object' && !Object.isFrozen(child)) freezeDeep(child);
  return value;
}

test('required fields and initial state are explicit', () => {
  assert.deepEqual(FIELDS.map(f => f.key), ['length', 'chest', 'waist', 'shoulder', 'sleeve']);
  const state = createInitialState();
  assert.equal(state.schemaVersion, 1);
  assert.equal(state.draft, null);
  assert.equal(state.pendingConfirmation, false);
  assert.equal(state.orders.length, 0);
});

const numberCases = [
  ['22', 22], ['२२', 22], ['22.5', 22.5], ['२२.२५', 22.25], ['.5', .5],
  ['22½', 22.5], ['22¼', 22.25], ['22¾', 22.75], ['22 1/2', 22.5], ['22 3/4', 22.75],
  ['बाईस', 22], ['अड़तीस', 38], ['अड़तीस', 38], ['छत्तीस', 36], ['चौंतीस', 34],
  ['साढ़े बाइस', 22.5], ['साढ़े बाईस', 22.5], ['सवा सत्रह', 17.25], ['पौने अठारह', 17.75],
  ['saadhe baais', 22.5], ['sadhe bais', 22.5], ['sawa satrah', 17.25], ['paune atharah', 17.75],
  ['half', .5], ['आधा', .5], ['चौथाई', .25], ['three quarters', .75], ['डेढ़', 1.5], ['ढाई', 2.5],
  ['twenty two', 22], ['thirty-eight', 38], ['twenty two and a half', 22.5], ['seventeen and a quarter', 17.25],
  ['twenty two point five', 22.5], ['twenty two point twenty five', 22.25], ['बाईस दशमलव पांच', 22.5],
  ['100', 100], ['सौ', 100], ['one hundred', 100], ['half inch maybe', null], ['38 or 40', null],
  ['twenty banana', null], ['1/0', null], ['-2', null], ['', null], ['infinity', null], ['thirty forty', null],
];
for (const [input, expected] of numberCases) test(`number: ${JSON.stringify(input)}`, () => assert.equal(parseNumber(input), expected));

test('one complete English capture creates only a draft', () => {
  const state = run(createInitialState(), full);
  assert.equal(state.draft.customer, 'Ravi');
  assert.deepEqual(state.draft.measurements, measurements);
  assert.equal(state.draft.dueDate, '2026-11-30');
  assert.equal(state.orders.length, 0);
  assert.equal(state.pendingConfirmation, false);
});

test('complete Hindi capture with words and fractional sleeve', () => {
  const state = run(createInitialState(), 'रवि के लिए नया कुर्ता। लंबाई चालीस, सीना अड़तीस, कमर छत्तीस, कंधा सत्रह, आस्तीन साढ़े बाइस');
  assert.equal(state.draft.customer, 'रवि');
  assert.deepEqual(state.draft.measurements, measurements);
});

test('complete Hinglish capture', () => {
  const state = run(createInitialState(), 'Ravi ke liye naya kurta. lambai chalis, seena adtees, kamar chhattis, kandha satrah, aasteen sadhe baais');
  assert.equal(state.draft.customer, 'Ravi');
  assert.deepEqual(state.draft.measurements, measurements);
});

test('exact planned Hinglish walkthrough works from capture through retrieval', () => {
  let state = createInitialState();
  state = run(state, 'Ravi ka naya kurta. Lambaai chalis, seena adtees, kamar chhattis, kandha satrah, aasteen saadhe baais inch.');
  assert.equal(state.needsClarification.length, 0, state.message);
  assert.equal(state.draft.customer, 'Ravi');
  assert.deepEqual(state.draft.measurements, measurements);
  state = run(state, 'aasteen aadha inch kam karo');
  assert.equal(state.draft.measurements.sleeve, 22);
  state = run(state, 'Naap padhkar sunao');
  assert.equal(state.pendingConfirmation, true, state.message);
  assert.equal(state.orders.length, 0);
  state = run(state, 'Haan, save karo');
  assert.equal(state.orders.length, 1, state.message);
  assert.equal(state.draft, null);
  assert.equal(state.orders[0].measurements.sleeve, 22);
  state.selectedOrderId = null;
  state = run(state, 'Ravi ka kurta dikhao');
  assert.equal(state.needsClarification.length, 0, state.message);
  assert.equal(state.selectedOrderId, 'N001');
  assert.match(state.message, /Sleeve 22/);
});

test('exact Hindi walkthrough works from capture through retrieval', () => {
  let state = createInitialState();
  state = run(state, 'रवि का नया कुर्ता। लंबाई चालीस, सीना अड़तीस, कमर छत्तीस, कंधा सत्रह, आस्तीन साढ़े बाइस इंच।');
  assert.equal(state.needsClarification.length, 0, state.message);
  assert.equal(state.draft.customer, 'रवि');
  assert.deepEqual(state.draft.measurements, measurements);
  state = run(state, 'आस्तीन आधा इंच कम करो');
  assert.equal(state.draft.measurements.sleeve, 22);
  state = run(state, 'नाप पढ़कर सुनाओ');
  assert.equal(state.pendingConfirmation, true, state.message);
  state = run(state, 'हाँ, सेव करो');
  assert.equal(state.orders.length, 1, state.message);
  assert.equal(state.draft, null);
  state.selectedOrderId = null;
  state = run(state, 'रवि का कुर्ता दिखाओ');
  assert.equal(state.needsClarification.length, 0, state.message);
  assert.equal(state.selectedOrderId, 'N001');
  assert.equal(state.orders[0].measurements.sleeve, 22);
});

for (const phrase of ['Naap padhkar sunao', 'Naap padh kar sunao', 'Naap padkar sunao', 'नाप पढ़कर सुनाओ', 'नाप पढ़ कर सुनाओ', 'Read it back.']) test(`natural readback: ${phrase}`, () => {
  const state = run(run(createInitialState(), full), phrase);
  assert.equal(state.pendingConfirmation, true, state.message);
  assert.equal(state.orders.length, 0);
});

for (const phrase of ['Haan, save karo', 'Haan. Save karo.', 'Han save kar do', 'हाँ सेव करो', 'हाँ, सेव करो।', 'हां सेव कर दो']) test(`natural confirmation: ${phrase}`, () => {
  const reviewed = run(run(createInitialState(), full), 'read back');
  const state = run(reviewed, phrase);
  assert.equal(state.orders.length, 1, state.message);
  assert.equal(state.draft, null);
});

for (const phrase of ['pichhla badlav wapas karo', 'pichla badlav wapas karo', 'पिछला बदलाव वापस करो']) test(`natural undo: ${phrase}`, () => {
  let state = run(run(createInitialState(), full), 'aasteen aadha inch kam karo');
  assert.equal(state.draft.measurements.sleeve, 22);
  state = run(state, phrase);
  assert.equal(state.draft.measurements.sleeve, 22.5, state.message);
  assert.equal(state.pendingConfirmation, false);
});

for (const phrase of ['right sleeve 22', 'left sleeve 22', 'sleeve 22 left', 'right shoulder 17 left shoulder 16', 'दायां आस्तीन बाइस', 'बायाँ कंधा सत्रह']) test(`left/right ambiguity fails closed: ${phrase}`, () => {
  const before = run(createInitialState(), full);
  const state = run(before, phrase);
  assert.deepEqual(state.draft, before.draft);
  assert.ok(state.needsClarification.length);
  assert.match(state.message, /left\/right/);
});

test('conjunctions separate measurement clauses', () => {
  const state = run(createInitialState(), 'new kurta for Ravi, length 40 and chest 38 and waist 36 and shoulder 17 and sleeve 22.5');
  assert.deepEqual(state.draft.measurements, measurements);
});

test('customer can be entered after creating a blank draft', () => {
  let state = run(createInitialState(), 'new kurta');
  assert.equal(state.draft.customer, '');
  state = run(state, 'customer Asha Devi');
  assert.equal(state.draft.customer, 'Asha Devi');
});

test('unknown name instructions do not become customer data', () => {
  const state = run(createInitialState(), 'new kurta for Ravi<script>alert');
  assert.equal(state.draft, null);
  assert.ok(state.needsClarification.length);
});

test('first save is review, second confirmation saves exactly once', () => {
  let state = run(createInitialState(), full);
  state = run(state, 'save');
  assert.equal(state.orders.length, 0);
  assert.equal(state.pendingConfirmation, true);
  assert.match(state.message, /All measurements in inches/);
  state = run(state, 'haan pakka', 'voice');
  assert.equal(state.orders.length, 1);
  assert.equal(state.draft, null);
  assert.equal(state.selectedOrderId, 'N001');
  assert.equal(state.orders[0].versions[0].source, 'voice');
  state = run(state, 'save');
  assert.equal(state.orders.length, 1);
  assert.equal(state.orders[0].version, 1);
});

test('review does not commit incomplete drafts', () => {
  let state = run(createInitialState(), 'new kurta for Ravi, chest 38');
  for (const command of ['read back', 'confirm', 'confirm']) state = run(state, command);
  assert.equal(state.orders.length, 0);
  assert.equal(state.pendingConfirmation, false);
  assert.match(state.message, /length/);
});

test('due date is optional; customer and all measurements are required', () => {
  let state = run(createInitialState(), 'new kurta for Asha, length 40 chest 38 waist 36 shoulder 17 sleeve 22.5');
  state = run(run(state, 'read back'), 'confirm');
  assert.equal(state.orders.length, 1);
  assert.equal(state.orders[0].dueDate, '');
});

test('Hindi self-correction chooses the replacement after nahi', () => {
  let state = run(createInitialState(), full);
  state = run(state, 'सीना अड़तीस नहीं साढ़े अड़तीस करो');
  assert.equal(state.draft.measurements.chest, 38.5);
});

test('Hinglish self-correction chooses final value', () => {
  let state = run(createInitialState(), full);
  state = run(state, 'chest 38 nahi 38.5');
  assert.equal(state.draft.measurements.chest, 38.5);
});

test('ambiguous English not pattern is refused', () => {
  const before = run(createInitialState(), full);
  const after = run(before, 'chest 38 not 40');
  assert.deepEqual(after.draft, before.draft);
  assert.ok(after.needsClarification.length);
});

test('explicit relative increase differs from absolute replacement', () => {
  let state = run(createInitialState(), full);
  state = run(state, 'increase chest by 0.5');
  assert.equal(state.draft.measurements.chest, 38.5);
  state = run(state, 'chest 39');
  assert.equal(state.draft.measurements.chest, 39);
  state = run(state, 'decrease chest by .5');
  assert.equal(state.draft.measurements.chest, 38.5);
});

test('Hindi relative corrections preserve quarter inches', () => {
  let state = run(createInitialState(), full);
  state = run(state, 'सीना आधा इंच बढ़ाओ');
  assert.equal(state.draft.measurements.chest, 38.5);
  state = run(state, 'सीना चौथाई इंच कम करो');
  assert.equal(state.draft.measurements.chest, 38.25);
});

for (const [phrase, expected] of [['sleeve aadha inch kam', 22], ['आस्तीन आधा इंच कम', 22], ['आस्तीन आधा इंच ज़्यादा', 23], ['aasteen aadha inch jyada', 23]]) test(`natural short relative phrase: ${phrase}`, () => {
  const state = run(run(createInitialState(), full), phrase);
  assert.equal(state.draft.measurements.sleeve, expected, state.message);
  assert.equal(state.needsClarification.length, 0);
});

const publishedRelativePhrases = [
  ['Shorten sleeve by half an inch', 22],
  ['Sleeve half an inch shorter', 22],
  ['Lengthen sleeve by half an inch', 23],
  ['Sleeve half an inch longer', 23],
];
for (const [phrase, expected] of publishedRelativePhrases) test(`published English alteration: ${phrase}`, () => {
  const before = run(createInitialState(), full);
  const state = run(before, phrase);
  assert.equal(state.needsClarification.length, 0, state.message);
  assert.equal(state.draft.measurements.sleeve, expected);
  assert.deepEqual({ ...state.draft.measurements, sleeve: 22.5 }, before.draft.measurements);
  assert.equal(state.pendingConfirmation, false);
});
for (const [phrase] of publishedRelativePhrases) test(`English alteration requires a base: ${phrase}`, () => {
  const before = run(createInitialState(), 'new kurta for Ravi');
  const state = run(before, phrase);
  assert.deepEqual(state.draft, before.draft);
  assert.match(state.message, /existing measurement/);
});

test('relative change without a prior value is refused', () => {
  const before = run(createInitialState(), 'new kurta for Ravi');
  const after = run(before, 'increase chest by 0.5');
  assert.deepEqual(after.draft, before.draft);
  assert.match(after.message, /existing measurement/);
});

test('opposing relative directions are refused', () => {
  const before = run(createInitialState(), full);
  const after = run(before, 'increase chest by 0.5 less');
  assert.deepEqual(after.draft, before.draft);
});

for (const command of [
  'chest 38 or 40', 'chest around 38', 'chest 38-40', 'chest -2', 'chest 0', 'chest 380',
  'chest 38.3', 'chest 38 centimetres', 'chest 96 cm', 'चेस्ट 96 सेंटीमीटर',
  'chest 38 banana', 'neck 15', 'chest 38 chest 40', 'waist 35, sleeve unknown',
  'chest 39, advance 500', 'chest 39, due 31 November 2026',
]) test(`unsafe/unknown command is atomic: ${command}`, () => {
  const before = run(createInitialState(), full);
  const after = run(before, command);
  assert.deepEqual(after.draft, before.draft);
  assert.ok(after.needsClarification.length);
  assert.equal(after.orders.length, 0);
});

test('invalid full capture does not leave a partial new draft', () => {
  const state = run(createInitialState(), 'new kurta for Ravi, length 40 chest 38 waist something');
  assert.equal(state.draft, null);
  assert.equal(state.orders.length, 0);
});

test('new measurement after readback invalidates confirmation', () => {
  let state = run(run(createInitialState(), full), 'read back');
  assert.equal(state.pendingConfirmation, true);
  state = run(state, 'chest 39');
  assert.equal(state.pendingConfirmation, false);
  state = run(state, 'confirm');
  assert.equal(state.orders.length, 0);
  assert.equal(state.pendingConfirmation, true);
});

test('unclear attempted correction also requires a fresh review', () => {
  let state = run(run(createInitialState(), full), 'read back');
  state = run(state, 'chest maybe 39');
  assert.equal(state.pendingConfirmation, false);
  assert.equal(state.draft.measurements.chest, 38);
});

test('undo restores only the unconfirmed change', () => {
  let state = run(createInitialState(), full);
  state = run(state, 'chest 39');
  assert.equal(state.draft.measurements.chest, 39);
  state = run(state, 'undo');
  assert.equal(state.draft.measurements.chest, 38);
  assert.equal(state.pendingConfirmation, false);
});

test('confirmed jobs cannot be deleted through undo', () => {
  const state = run(saved(), 'undo');
  assert.equal(state.orders.length, 1);
  assert.equal(state.orders[0].version, 1);
  assert.equal(state.draft, null);
});

test('correction to saved job creates v2 draft, preserving v1', () => {
  const original = freezeDeep(saved());
  const oldVersion = structuredClone(original.orders[0].versions[0]);
  let state = run(original, 'chest 39');
  assert.equal(state.draft.baseVersion, 1);
  assert.equal(state.draft.orderId, 'N001');
  assert.equal(state.orders[0].measurements.chest, 38);
  assert.equal(state.orders[0].version, 1);
  state = run(run(state, 'read back'), 'confirm');
  assert.equal(state.orders[0].version, 2);
  assert.equal(state.orders[0].measurements.chest, 39);
  assert.deepEqual(state.orders[0].versions[0], oldVersion);
  assert.equal(state.orders[0].versions[1].measurements.chest, 39);
  assert.deepEqual(original.orders[0].versions[0], oldVersion);
});

test('draft retains a separately cloned measurement object', () => {
  const original = saved();
  const state = run(original, 'edit order N001');
  state.draft.measurements.chest = 99;
  assert.equal(original.orders[0].measurements.chest, 38);
  assert.equal(state.orders[0].measurements.chest, 38);
});

test('stale base version refuses commit', () => {
  let state = run(saved(), 'chest 39');
  state = run(state, 'read back');
  state.orders[0].version = 2;
  state = run(state, 'confirm');
  assert.equal(state.orders[0].measurements.chest, 38);
  assert.match(state.message, /changed after/);
});

test('reviewing an unchanged saved job cannot create duplicate versions', () => {
  let state = run(saved(), 'edit order N001');
  state = run(run(state, 'read back'), 'confirm');
  assert.equal(state.orders[0].version, 1);
  assert.equal(state.orders[0].versions.length, 1);
  assert.equal(state.draft, null);
  assert.match(state.message, /No duplicate version/);
});

test('identical new job is blocked after review', () => {
  let state = run(saved(), full);
  state = run(run(state, 'read back'), 'confirm');
  assert.equal(state.orders.length, 1);
  assert.ok(state.draft);
  assert.match(state.message, /identical open job/);
});

test('exact retrieval by customer and job id', () => {
  let state = run(saved(), 'show Ravi');
  assert.equal(state.selectedOrderId, 'N001');
  assert.match(state.message, /version 1/);
  state = run(state, 'show order N001');
  assert.equal(state.selectedOrderId, 'N001');
  assert.equal(state.needsClarification.length, 0);
});

test('Hindi retrieval and Romanized retrieval match exact customer names', () => {
  let state = run(saved('रवि'), 'रवि का कुर्ता दिखाओ');
  assert.equal(state.selectedOrderId, 'N001');
  assert.equal(state.needsClarification.length, 0);
  state = run(saved(), 'Ravi ka kurta dikhao');
  assert.equal(state.needsClarification.length, 0);
});

test('two matching customers require explicit job selection', () => {
  let state = saved();
  state = run(state, full.replace('30 November', '29 November'));
  state = run(run(state, 'read back'), 'confirm');
  assert.equal(state.orders.length, 2);
  state.selectedOrderId = null;
  state = run(state, 'show Ravi');
  assert.equal(state.selectedOrderId, null);
  assert.match(state.message, /2 jobs match/);
  state = run(state, 'show order N002');
  assert.equal(state.selectedOrderId, 'N002');
});

test('opening or creating another job never silently discards a draft', () => {
  const before = run(saved(), 'chest 39');
  assert.deepEqual(run(before, 'show order N001').draft, before.draft);
  assert.deepEqual(run(before, 'new kurta for Asha').draft, before.draft);
});

test('discard and undo recover an unconfirmed draft', () => {
  const before = run(createInitialState(), full);
  let state = run(before, 'discard draft');
  assert.equal(state.draft, null);
  state = run(state, 'undo');
  assert.deepEqual(state.draft, before.draft);
});

const dateCases = [
  ['due 2026-11-30', '2026-11-30'], ['due 30 November 2026', '2026-11-30'],
  ['due ३० नवंबर २०२६', '2026-11-30'], ['due तीस नवंबर 2026', '2026-11-30'],
  ['due 30th November 2026', '2026-11-30'], ['due November 30 2026', '2026-11-30'],
  ['due today', '2026-11-28'], ['due tomorrow', '2026-11-29'], ['due आज', '2026-11-28'],
  ['due 29 February 2028', '2028-02-29'], ['due none', ''],
];
for (const [command, expected] of dateCases) test(`date: ${command}`, () => {
  const state = run(run(createInitialState(), 'new kurta for Ravi'), command);
  assert.equal(state.draft.dueDate, expected);
  assert.equal(state.needsClarification.length, 0);
});

for (const command of ['due 31 November 2026', 'due 29 February 2026', 'due 2026-02-31', 'due 11/12/2026', 'due 30 November', 'due kal', 'due कल', 'due परसों', 'due next Monday', 'due 30.5 November 2026']) test(`ambiguous/invalid date: ${command}`, () => {
  const before = run(createInitialState(), full);
  const state = run(before, command);
  assert.deepEqual(state.draft, before.draft);
  assert.ok(state.needsClarification.length);
});

test('mark ready preserves confirmed measurement history', () => {
  const original = saved();
  const state = run(original, 'mark ready');
  assert.equal(state.orders[0].status, 'ready');
  assert.deepEqual(state.orders[0].versions, original.orders[0].versions);
  assert.equal(original.orders[0].status, 'open');
});

test('ready cannot silently ignore an unfinished edit', () => {
  const before = run(saved(), 'chest 39');
  const state = run(before, 'mark ready');
  assert.equal(state.orders[0].status, 'open');
  assert.deepEqual(state.draft, before.draft);
});

test('notes become reviewed drafts and remain out of measurements', () => {
  let state = run(saved(), 'note side pockets');
  assert.equal(state.draft.notes, 'side pockets');
  assert.equal(state.orders[0].notes, '');
  state = run(run(state, 'read back'), 'confirm');
  assert.equal(state.orders[0].notes, 'side pockets');
  assert.deepEqual(state.orders[0].measurements, measurements);
});

test('readback identifies units and missing information', () => {
  const state = run(createInitialState(), 'new kurta for Ravi, chest 38');
  assert.match(readback(state), /Length not set/);
  assert.match(readback(state), /All measurements in inches/);
  assert.match(readback(state), /Due date not set/);
});

test('blank/oversized/unrecognized commands do not change records', () => {
  const original = freezeDeep(saved());
  for (const command of ['', ' '.repeat(4), 'delete everything', 'x'.repeat(2100)]) {
    const state = run(original, command);
    assert.deepEqual(state.orders, original.orders);
    assert.equal(state.draft, null);
    assert.ok(state.needsClarification.length);
  }
});

test('processing never mutates nested input state', () => {
  const original = freezeDeep(run(createInitialState(), full));
  const before = JSON.stringify(original);
  run(original, 'waist 35');
  run(original, 'read back');
  run(original, 'due unknown');
  assert.equal(JSON.stringify(original), before);
});

test('audit and undo history stay bounded', () => {
  let state = run(createInitialState(), full);
  for (let i = 0; i < 125; i++) state = run(state, `chest ${i % 2 ? 38 : 39}`);
  assert.equal(state.undoStack.length, 20);
  assert.equal(state.audit.length, 100);
});

test('demo data is explicitly fictional and can be retrieved', () => {
  const state = seedDemoState(NOW);
  assert.equal(state.demo, true);
  assert.ok(state.orders.every(order => order.demo && order.notes.includes('Fictional sample')));
  assert.equal(state.orders[0].dueDate, '2026-11-28');
  assert.equal(run(state, 'show Ravi').selectedOrderId, 'N001');
  assert.equal(createInitialState().orders.length, 0);
});
