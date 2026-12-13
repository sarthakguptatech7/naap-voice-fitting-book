import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, parseInspection, processCommand, seedDemoState } from '../public/core.mjs';
import { checkTurn, exampleCheck, startCheck } from '../public/check.mjs';

// These are simulated final transcripts, independent of the speech provider.
const now = '2026-12-13T03:00:00.000Z';
const say = (s, text) => processCommand(s, text, { now, source: 'voice' });
const blank = () => say(createInitialState(), 'new kurta for Ravi');
const repeat = () => say(seedDemoState(now), 'repeat order one');
const read = (s, text) => checkTurn(s, text, 'voice');

test('a new job isolates the name from the request in either word order', () => {
  for (const [phrase, customer] of [
    ['रवि का नया कुर्ता बनाओ।', 'रवि'], ['रवि के लिए एक नया कुर्ता बना दो', 'रवि'],
    ['नया कुर्ता रवि के लिए', 'रवि'], ['नया कुर्ता बनाओ रवि के लिए।', 'रवि'],
    ['न्यू कुर्ता फॉर रवि', 'रवि'], ['Ravi ka naya kurta banao', 'Ravi'],
    ['Please start a new kurta for Ravi.', 'Ravi'], ['New kurta for Asha Devi, please.', 'Asha Devi'],
    ['नया कुर्ता बनाओ', ''], ['naya kurta banao', ''],
  ]) {
    const state = say(createInitialState(), phrase);
    assert.equal(state.draft?.customer, customer, phrase);
    assert.equal(state.lastTranscript, phrase);
    assert.equal(state.orders.length, 0);
  }
});

test('partial names, commands in the name and unfinished batches create no job', () => {
  for (const phrase of [
    'new kurta for', 'new kurta for Ravi and', 'new kurta for Ravi save it',
    'नया कुर्ता रवि के', 'नया कुर्ता रवि सेव करो', 'new kurta for Ravi with length 40 chest',
    'रवि का नया कुर्ता बनाओ, लंबाई 40 और आस्तीन साढ़े',
  ]) {
    const state = say(createInitialState(), phrase);
    assert.equal(state.draft, null, phrase);
    assert.equal(state.lastIntent, 'clarify', phrase);
  }
});

test('natural Hindi and English multi-field turns keep the name and all five values intact', () => {
  for (const phrase of [
    'Ravi के लिए नया कुर्ता बनाओ। लंबाई४० इंच, सीना38, कमर ३६, कंधा 17 और आस्तीन साढ़े बाईस इंच है।',
    'Please create a new kurta for Ravi with length 40in, chest38, waist 36, shoulders 17 and sleeve 22 1 / 2 inches.',
    'Ravi ka naya kurta banao aur lambai 40, seena 38, kamar 36, kandha 17 aur aasteen 22 aur aadha inch.',
  ]) {
    const state = say(createInitialState(), phrase);
    assert.equal(state.draft?.customer, 'Ravi', phrase);
    assert.deepEqual(state.draft.measurements, { length: 40, chest: 38, waist: 36, shoulder: 17, sleeve: 22.5 });
  }
});

test('one unambiguous spoken fraction has the same value on both screens', () => {
  for (const [phrase, value] of [
    ['आस्तीन साढ़े बाईस इंच है', 22.5], ['स्लीव सवा बाईस', 22.25], ['sleeve 22 and a half', 22.5],
    ['sleeve 22 1/2', 22.5], ['sleeve22 1 / 2', 22.5], ['आस्तीन साढ़े22इंच', 22.5],
    ['आस्तीन का नाप २२ प्वाइंट २ ५ इंच है।', 22.25], ['आस्तीन २२ और हाफ', 22.5],
    ['sleeve 22 3⁄4', 22.75], ['sleeve 22.25in', 22.25], ['स्लीव की लंबाई सवा२२', 22.25],
    ['sleeve 22 inch and one-quarter', 22.25], ['sleeve 22 aur aadha inch', 22.5],
  ]) {
    assert.equal(say(blank(), phrase).draft.measurements.sleeve, value, phrase);
    assert.deepEqual(parseInspection(phrase, 'sleeve'), { value }, phrase);
  }
});

test('a spoken target and a relative alteration stay distinct and require a new review', () => {
  const reviewed = say(repeat(), 'review');
  for (const [phrase, value] of [
    ['आस्तीन 22.25 इंच की कर दो', 22.25], ['आस्तीन सवा बाईस इंच रखिए', 22.25],
    ['आस्तीन आधा इंच कम कर दीजिए', 22], ['स्लीव हाफ इंच कम करो', 22],
    ['aasteen aadha inch badha do', 23], ['आस्तीन आधा इंच बढ़ा दीजिए', 23],
    ['sleeve 1/2-inch shorter', 22], ['sleeve one-quarter inch shorter', 22.25],
  ]) {
    const result = say(reviewed, phrase);
    assert.deepEqual(result.draft.measurements, { ...reviewed.draft.measurements, sleeve: value }, phrase);
    assert.equal(result.pendingConfirmation, false);
    assert.deepEqual(result.orders, reviewed.orders);
    assert.ok(parseInspection(phrase, 'sleeve').error, phrase);
  }
});

test('an unfinished utterance cannot overwrite the draft or be confirmed as a whole number', () => {
  const base = say(repeat(), 'read back');
  for (const phrase of [
    'sleeve 23 and', 'आस्तीन 23 और', 'sleeve 23 aur', 'sleeve 23 1 /', 'sleeve 23 point',
    'स्लीव सवा', 'sleeve 22 5', 'sleeve 23.5cm', 'आस्तीन 23 या 24', 'sleeve22-23',
  ]) {
    const held = say(base, phrase);
    assert.deepEqual(held.draft, base.draft, phrase);
    assert.equal(held.pendingConfirmation, false, phrase);
    assert.deepEqual(say(held, 'confirm').orders, base.orders, phrase);
    assert.ok(parseInspection(phrase, 'sleeve').error, phrase);
  }
  assert.equal(say(say(blank(), 'आस्तीन'), 'साढ़े 22').draft.measurements.sleeve, 22.5);
  assert.equal(say(say(base, 'आस्तीन 23 और'), 'सवा 23').draft.measurements.sleeve, 23.25);
  assert.deepEqual(say(base, 'साढ़े 22').draft, base.draft);
});

test('mixed scripts permit deliberate review and confirmation in separate turns', () => {
  const draft = repeat();
  for (const phrase of [
    'नाप पढ़ के सुनाओ', 'माप सुनाओ', 'रीड बैक', 'naap padh ke sunao', 'Read it back please.', 'Read back the measurements.',
  ]) {
    const reviewed = say(draft, phrase);
    assert.equal(reviewed.pendingConfirmation, true, phrase);
    assert.deepEqual(reviewed.orders, draft.orders);
  }
  const reviewed = say(draft, 'माप सुनाओ');
  for (const phrase of ['हाँ, save कर दो।', 'हाँ save करो', 'कन्फर्म', 'कंफर्म', 'कन्फ़र्म', 'Yes, save it.']) {
    assert.deepEqual(say(draft, phrase).orders, draft.orders, phrase);
    assert.equal(say(reviewed, phrase).orders.length, 3, phrase);
  }
  for (const phrase of ['yes', 'हाँ', 'जी हाँ', 'सेव मत करो', 'हाँ सेफ करो', 'कंफर्म?', 'no, save it', 'save it and undo']) {
    assert.deepEqual(say(reviewed, phrase).orders, draft.orders, phrase);
  }
});

test('order numbers stay exact and names in another script still need selection', () => {
  const book = seedDemoState(now);
  for (const phrase of ['रिपीट ऑर्डर वन', 'रिपीट ऑर्डर 1', 'ऑर्डर नंबर १ रिपीट कर दो', 'repeat ऑर्डर एक']) {
    assert.equal(say(book, phrase).draft?.copiedFrom.orderId, 'N001', phrase);
  }
  assert.equal(say(book, 'Ravi ka naap dikhao').selectedOrderId, 'N001');
  const ask = say(book, 'रवि का नाप दिखाओ');
  assert.equal(ask.selectedOrderId, null);
  assert.deepEqual(ask.pendingChoice, {action: 'open', orderIds: ['N001']});
  assert.equal(say(ask, '0.1').selectedOrderId, null);
  assert.equal(say(ask, 'ऑर्डर वन').selectedOrderId, 'N001');
});

test('the checker shares field aliases but cannot treat a save or a question as confirmation', () => {
  const first = startCheck(exampleCheck());
  const selected = read(read(first, 'शोल्डर'), 'स्लीव');
  assert.equal(selected.key, 'sleeve');
  const waiting = read(selected, 'स्लीव सवा बाईस');
  assert.equal(waiting.pending.q, 89);
  for (const phrase of ['हाँ', 'सेव करो', 'confirm?', 'कंफर्म?', 'कंफर्म मत करो']) {
    assert.deepEqual(read(waiting, phrase).seen, [], phrase);
  }
  assert.equal(read(waiting, 'कंफर्म करो।').seen[0].match, true);
});
