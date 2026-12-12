import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, processCommand, readback, seedDemoState } from '../public/core.mjs';

const now = '2026-12-12T16:00:00.000Z';
const voice = (state, text) => processCommand(state, text, { now, source: 'voice' });
const steps = (state, ...commands) => commands.reduce(voice, state);
const sample = () => seedDemoState(now);
const fit = 'new kurta for Ravi, length 40 chest 38 waist 36 shoulder 17 sleeve 22.5';
const confirmed = () => steps(createInitialState(), fit, 'body measurements', 'read back', 'confirm');

test('repeat copies the exact confirmed version and leaves due date, notes, status and source history behind', () => {
  const previous = steps(confirmed(), 'sleeve 23', 'due tomorrow', 'note Blue buttons', 'review', 'save', 'mark ready');
  const source = structuredClone(previous.orders[0]);
  const draft = voice(previous, 'repeat order N001');
  assert.equal(draft.lastIntent, 'repeat');
  assert.equal(draft.selectedOrderId, null);
  assert.equal(draft.draft.orderId, null);
  assert.equal(draft.draft.baseVersion, 0);
  assert.equal(draft.draft.basis, 'body');
  assert.equal(draft.draft.dueDate, '');
  assert.equal(draft.draft.notes, '');
  assert.equal(draft.draft.measurements.sleeve, 23);
  assert.deepEqual(draft.draft.copiedFrom, { orderId: 'N001', version: 2, measurements: source.measurements });
  assert.notEqual(draft.draft.measurements, draft.draft.copiedFrom.measurements);
  assert.notEqual(draft.draft.measurements, draft.orders[0].measurements);
  assert.match(readback(draft), /New order using N001, version 2/);
  const reviewed = voice(draft, 'save');
  assert.equal(reviewed.orders.length, 1);
  const saved = voice(reviewed, 'confirm');
  assert.deepEqual(saved.orders[0], source);
  const repeat = saved.orders[1];
  assert.equal(repeat.id, 'N002');
  assert.equal(repeat.version, 1);
  assert.equal(repeat.status, 'open');
  assert.deepEqual(repeat.copiedFrom, draft.draft.copiedFrom);
  assert.deepEqual(repeat.versions[0].copiedFrom, repeat.copiedFrom);
  assert.equal(repeat.versions[0].basis, 'body');
  assert.equal(voice(saved, 'confirm').orders.length, 2);
});

test('explicit copy allows a second identical open garment, accidental duplicate creation still fails', () => {
  const book = confirmed();
  const blocked = steps(book, fit, 'basis body', 'review', 'confirm');
  assert.match(blocked.message, /identical open job/);
  assert.equal(blocked.orders.length, 1);
  const repeated = steps(book, 'repeat Ravi', 'review', 'confirm');
  assert.equal(repeated.orders.length, 2);
  assert.deepEqual(repeated.orders[0].measurements, repeated.orders[1].measurements);
  const edited = steps(repeated, 'edit order N002', 'shoulder 17.25', 'review', 'confirm');
  assert.equal(edited.orders.length, 2);
  assert.equal(edited.orders[1].version, 2);
  assert.deepEqual(edited.orders[1].copiedFrom, repeated.orders[1].copiedFrom);
  assert.deepEqual(edited.orders[1].versions[0], repeated.orders[1].versions[0]);
  assert.deepEqual(edited.orders[0], book.orders[0]);
});

test('a repeat stays pinned to its source version after the source receives another alteration', () => {
  const book = steps(confirmed(), 'repeat this order', 'review', 'confirm', 'edit order N001', 'sleeve 24', 'review', 'confirm');
  const saved = steps(book, 'edit order N002', 'sleeve 22', 'review', 'confirm');
  assert.equal(saved.orders[0].measurements.sleeve, 24);
  assert.equal(saved.orders[1].copiedFrom.version, 1);
  assert.equal(saved.orders[1].copiedFrom.measurements.sleeve, 22.5);
  assert.equal(saved.orders[1].measurements.sleeve, 22);
  const corrupt = steps(saved, 'repeat order N001', 'review');
  corrupt.draft.copiedFrom.measurements.sleeve = 10;
  const refused = voice(corrupt, 'save');
  assert.equal(refused.orders.length, 2);
  assert.ok(refused.needsClarification.length);
  assert.equal(refused.pendingConfirmation, false);
});

test('repeat cannot replace an unfinished draft and undo never restores old order lists', () => {
  const book = voice(confirmed(), 'repeat order N001');
  const blocked = voice(book, 'repeat order N001');
  assert.ok(blocked.needsClarification.length);
  assert.deepEqual(blocked.draft, book.draft);
  assert.equal(Object.hasOwn(book.undoStack.at(-1), 'orders'), false);
  const changed = voice(book, 'sleeve 21');
  const undone = voice(changed, 'undo');
  assert.deepEqual(undone.draft, book.draft);
  undone.undoStack.at(-1).orders = []; // Snapshot written by an older app.
  const original = voice(undone, 'undo');
  assert.equal(original.orders.length, 1);
  assert.equal(original.selectedOrderId, 'N001');
  assert.equal(original.draft, null);
});

for (const phrase of ['new kurta from order N001', 'repeat order one', 'Ravi ke pichhle naap se naya kurta', 'Ravi ka ek aur kurta, same fit']) {
  test(`repeat command follows the prior fit: ${phrase}`, () => {
    const state = voice(sample(), phrase);
    assert.equal(state.draft?.copiedFrom.orderId, 'N001', state.message);
    assert.equal(state.draft?.measurements.sleeve, 22.5);
  });
}

test('a script change suggests even a single match and retains the repeat intent until selection', () => {
  const ask = voice(sample(), 'रवि के पिछले नाप से नया कुर्ता');
  assert.deepEqual(ask.pendingChoice, { action: 'repeat', orderIds: ['N001'] });
  assert.equal(ask.draft, null);
  assert.equal(ask.selectedOrderId, null);
  const wrong = voice(ask, 'N002');
  assert.deepEqual(wrong.pendingChoice, ask.pendingChoice);
  const selected = voice(wrong, 'पहला वाला');
  assert.equal(selected.pendingChoice, null);
  assert.equal(selected.draft.copiedFrom.orderId, 'N001');
  assert.equal(selected.draft.customer, 'Ravi');
  const devanagari = steps(createInitialState(), fit.replace('Ravi', 'रवि'), 'review', 'confirm');
  const lookup = voice(devanagari, 'show Ravi');
  assert.equal(lookup.selectedOrderId, null);
  assert.equal(voice(lookup, 'ऑर्डर एक').selectedOrderId, 'N001');
});

test('same-name choices preserve each intended operation and never act on stale or unrelated selection', () => {
  const book = steps(sample(), 'repeat order N001', 'sleeve 21', 'review', 'confirm', 'show Asha');
  const query = voice(book, 'repeat Ravi');
  assert.deepEqual(query.pendingChoice, { action: 'repeat', orderIds: ['N001', 'N003'] });
  assert.equal(query.selectedOrderId, null);
  assert.equal(voice(query, 'yes').draft, null);
  assert.equal(voice(query, 'sleeve 19').draft, null);
  assert.equal(voice(query, 'N002').draft, null);
  const chosen = voice(query, 'दूसरा वाला');
  assert.equal(chosen.draft.copiedFrom.orderId, 'N003');
  assert.equal(chosen.draft.measurements.sleeve, 21);
  assert.equal(chosen.draft.orderId, null);
  assert.equal(steps(book, 'show Ravi', 'first one').selectedOrderId, 'N001');
  assert.equal(steps(book, 'edit Ravi', 'order three').draft.orderId, 'N003');
  assert.equal(steps(book, 'edit Ravi', 'cancel').pendingChoice, null);
  const noMatch = voice(book, 'show Raghav');
  assert.equal(noMatch.selectedOrderId, null);
  assert.equal(voice(noMatch, 'sleeve 19').draft, null);
});

for (const phrase of [
  'sleeve half an inch shorter, actually just a quarter',
  'shorten sleeve by half an inch, no, just a quarter of an inch',
  'आस्तीन आधा इंच कम, नहीं सिर्फ एक चौथाई इंच कम',
  'आस्तीन आधा इंच कम नहीं सिर्फ़ चौथाई इंच',
  'aasteen aadha inch kam, nahi sirf ek chauthai inch kam',
]) {
  test(`self-correction applies the replacement once against the copied fit: ${phrase}`, () => {
    const base = voice(sample(), 'repeat order N001');
    const changed = voice(base, phrase);
    assert.equal(changed.draft.measurements.sleeve, 22.25, changed.message);
    assert.equal(changed.draft.copiedFrom.measurements.sleeve, 22.5);
    assert.deepEqual(voice(changed, 'undo').draft, base.draft);
    const result = steps(changed, 'read back', 'हाँ सेव करो');
    assert.equal(result.orders[2].measurements.sleeve, 22.25);
    assert.equal(result.orders[0].measurements.sleeve, 22.5);
  });
}

test('a correction split across voice turns replaces the amount, while a new explicit change is cumulative', () => {
  const draft = voice(sample(), 'repeat order N001');
  const first = voice(draft, 'sleeve half an inch shorter');
  assert.equal(first.draft.measurements.sleeve, 22);
  const correction = voice(first, 'actually just a quarter');
  assert.equal(correction.draft.measurements.sleeve, 22.25);
  assert.deepEqual(voice(correction, 'undo').draft, draft.draft);
  assert.equal(voice(first, 'half an inch shorter').draft.measurements.sleeve, 21.5);
  const ambiguous = voice(first, 'actually 21');
  assert.equal(ambiguous.draft.measurements.sleeve, 22);
  assert.equal(ambiguous.pendingField, 'sleeve');
  assert.equal(voice(ambiguous, '21').draft.measurements.sleeve, 21);
});

test('an isolated adjustment asks which field and a missing or uncertain measurement accepts a focused answer', () => {
  const draft = voice(sample(), 'repeat order N001');
  const ask = voice(draft, 'half an inch shorter');
  assert.deepEqual(ask.draft, draft.draft);
  assert.equal(ask.pendingAdjustment, 'half an inch shorter');
  const fixed = voice(ask, 'आस्तीन');
  assert.equal(fixed.draft.measurements.sleeve, 22);
  assert.equal(fixed.pendingAdjustment, null);
  const unclear = voice(fixed, 'sleeve 21 or 23');
  assert.equal(unclear.pendingField, 'sleeve');
  const answer = voice(unclear, 'सवा बाईस इंच');
  assert.equal(answer.draft.measurements.sleeve, 22.25);
  assert.equal(answer.pendingField, null);
  assert.deepEqual(voice(answer, '23').draft, answer.draft);
  const missing = steps(createInitialState(), fit.replace(' sleeve 22.5', ''), 'review');
  assert.equal(missing.pendingField, 'sleeve');
  assert.equal(voice(missing, '22.5').draft.measurements.sleeve, 22.5);
});

test('basis-only changes require fresh review and are recorded in history without converting any measurements', () => {
  const current = confirmed();
  const reviewed = steps(current, 'edit this', 'review');
  const changed = voice(reviewed, 'तैयार कुर्ते का नाप');
  assert.equal(changed.draft.basis, 'finished');
  assert.equal(changed.pendingConfirmation, false);
  assert.deepEqual(changed.draft.measurements, current.orders[0].measurements);
  assert.equal(voice(changed, 'confirm').orders[0].version, 1);
  const committed = steps(changed, 'read back', 'confirm');
  assert.deepEqual(committed.orders[0].versions.map(v => v.basis), ['body', 'finished']);
  assert.equal(voice(committed, 'basis unspecified').draft.basis, 'unspecified');
  assert.equal(voice(committed, 'शरीर का नाप').draft.basis, 'body');
  const differentBasis = steps(current, fit, 'finished garment measurements', 'review', 'confirm');
  assert.equal(differentBasis.orders.length, 2);
});

test('voice requires a deliberate save phrase even when the draft was reviewed', () => {
  const reviewed = steps(createInitialState(), fit, 'review');
  for (const words of ['haan', 'yes', 'हाँ', 'हां', 'सब ठीक है']) {
    const reply = voice(reviewed, words);
    assert.equal(reply.orders.length, 0);
    assert.equal(reply.pendingConfirmation, true);
    assert.equal(voice(reply, 'पक्का').orders.length, 1);
  }
});

test('notes preserve original mixed-language text and clear only after a fresh review', () => {
  const note = 'Blue Shell Buttons, दो Pocket — A-2!';
  const state = voice(confirmed(), 'नोट ' + note);
  assert.equal(state.draft.notes, note);
  assert.ok(readback(state).includes(note));
  const reviewed = voice(state, 'review');
  for (const command of ['clear note', 'नोट हटाओ']) {
    const cleared = voice(reviewed, command);
    assert.equal(cleared.draft.notes, '');
    assert.equal(cleared.pendingConfirmation, false);
    assert.equal(voice(cleared, 'undo').draft.notes, note);
  }
  assert.deepEqual(voice(state, 'note <script>').draft, state.draft);
  assert.deepEqual(voice(state, 'note line\u0001break').draft, state.draft);
});

test('ambiguous self-correction, missing baselines, unsupported units and mixed directional scopes fail atomically', () => {
  const book = steps(sample(), 'repeat order N001', 'review');
  for (const text of ['sleeve half an inch shorter, actually 22', 'sleeve shorter 0.5, no, a quarter or half',
    'sleeve 22.5 cm', 'shorten sleeve by half, chest 2', 'sleeve 22 3/2', 'sleeve 22, no, maybe 23']) {
    const result = voice(book, text);
    assert.deepEqual(result.draft, book.draft, text);
    assert.equal(result.pendingConfirmation, false);
    assert.ok(result.needsClarification.length, text);
  }
  const blank = steps(createInitialState(), 'new kurta for Asha', 'sleeve half an inch shorter, actually just a quarter');
  assert.equal(blank.draft.measurements.sleeve, undefined);
  assert.ok(blank.needsClarification.length);
});

test('target wording never becomes an unintended delta and an unsigned “by” never replaces a fit', () => {
  const book = steps(sample(), 'repeat order one', 'review');
  for (const phrase of [
    'chest increase to 40', 'sleeve increase to 23 inches', 'sleeve reduce to 21',
    'reduce the sleeve to 21', 'sleeve by one inch', 'change sleeve by 2 inches',
    'स्लीव कम करो 21 पर', 'आस्तीन बढ़ाओ 23 तक', 'स्लीव by 2 inches',
  ]) {
    const result = voice(book, phrase);
    assert.deepEqual(result.draft, book.draft, phrase);
    assert.equal(result.pendingConfirmation, false, phrase);
    assert.ok(result.needsClarification.length, phrase);
  }
  assert.equal(voice(book, 'chest increase by 2 inches').draft.measurements.chest, 40);
  assert.equal(voice(book, 'set chest to 40').draft.measurements.chest, 40);
});

test('ordinary spoken articles and Hindi shorter or longer wording still apply one precise delta', () => {
  const book = voice(sample(), 'repeat order one');
  for (const [phrase, expected] of [
    ['Please shorten the sleeve by a quarter of an inch', 22.25],
    ['Increase the sleeve by an inch', 23.5],
    ['sleeve an inch shorter', 21.5],
    ['स्लीव एक चौथाई इंच छोटी करो', 22.25],
    ['आस्तीन आधा इंच लंबी कर दो', 23],
    ['aasteen ek chauthai inch chhoti karo', 22.25],
  ]) {
    const result = voice(book, phrase);
    assert.equal(result.draft.measurements.sleeve, expected, phrase + ' — ' + result.message);
  }
});
