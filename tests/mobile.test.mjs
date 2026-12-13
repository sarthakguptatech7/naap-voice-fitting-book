import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMobile, validMobile } from '../public/mobile.mjs';
import { changeMobile, createInitialState, processCommand, readback } from '../public/core.mjs';
import { parseBackup, parseStoredBook, validateBookState } from '../public/backup.mjs';
import { listOrders, hasDraftDetails } from '../public/workday.mjs';

const india = '919876543210';
const other = '12025550124';
const start = () => processCommand(createInitialState(), 'new kurta for Ravi length 40 chest 38 waist 36 shoulder 17 sleeve 23');
const save = state => processCommand(processCommand(state, 'review'), 'confirm');

test('convert local, Devanagari and explicit international numbers to digits only', () => {
  for (const raw of ['98765 43210', '(098765) 43210', '९८७६५४३२१०', '+91-98765-43210', '0091 98765 43210', india]) {
    assert.equal(normalizeMobile(raw), india);
  }
  assert.equal(normalizeMobile('9123456789'), '919123456789');
  assert.equal(normalizeMobile('+1 (202) 555-0124'), other);
  assert.equal(normalizeMobile('0012025550124'), other);
  assert.equal(normalizeMobile('  '), '');
  for (const raw of ['oops', '+', '987654321', '5123456789', '12025550124', '+91 0123456789', '+91 5123456789', '+00000000', '+1234567890123456', '9876543210 ext 1', 9876543210, null]) {
    assert.equal(normalizeMobile(raw), null);
  }
  for (const bad of ['', '+919876543210', '+12025550124', '915555555555', 12025550124, '0012025550124', false]) assert.equal(validMobile(bad), false);
  assert.ok(validMobile(india) && validMobile(other));
});

test('contact-only edits are immutable, cancel approval and stay out of speech and audit', () => {
  const original = processCommand(start(), 'review');
  const edited = changeMobile(original, india);
  assert.ok(original.pendingConfirmation);
  assert.ok(!edited.pendingConfirmation && !('mobile' in original.draft));
  assert.equal(edited.draft.mobile, india);
  assert.equal(edited.lastTranscript, original.lastTranscript);
  assert.equal(changeMobile(edited, india), edited);
  assert.ok(!JSON.stringify([edited.audit, readback(edited), edited.undoStack, edited.message]).includes(india));
  assert.equal(processCommand(edited, 'confirm').orders.length, 0);
  assert.throws(() => changeMobile(createInitialState(), india));
  assert.throws(() => changeMobile(edited, '+' + india));
  assert.throws(() => changeMobile(edited, null));
  assert.equal(hasDraftDetails({mobile: india}), true);
});

test('repeats, renames and undo cannot revive a stale recipient', () => {
  const first = changeMobile(start(), india);
  const switched = processCommand(first, 'garment sari', {source: 'controls'});
  assert.equal(switched.draft.mobile, india);
  assert.equal(switched.draft.garment, 'sari');
  assert.ok(!JSON.stringify(switched.undoStack).includes(india));
  const updated = changeMobile(switched, other);
  const undone = processCommand(updated, 'undo');
  assert.equal(undone.draft.mobile, other);
  assert.equal(undone.draft.garment, 'kurta');
  assert.ok(!('mobile' in processCommand(changeMobile(switched, ''), 'undo').draft));
  const renamed = processCommand(first, 'customer Asha', {source:'controls'});
  assert.equal(renamed.draft.customer, 'Asha');
  assert.ok(!('mobile' in renamed.draft));
  assert.ok(!('mobile' in processCommand(changeMobile(renamed, other), 'undo').draft));
  const repeated = processCommand(save(first), 'repeat this order');
  assert.equal(repeated.draft.customer, first.draft.customer);
  assert.ok(!('mobile' in repeated.draft));
});

test('contact travels with each version through editing, backup and local storage', () => {
  const initial = changeMobile(start(), india);
  const saved = save(validateBookState(initial));
  assert.equal(saved.orders[0].mobile, india);
  const editing = processCommand(saved, 'edit order N001');
  assert.equal(editing.draft.mobile, india);
  assert.equal(save(editing).orders[0].version, 1);
  const corrected = save(changeMobile(editing, other));
  assert.equal(corrected.orders[0].mobile, other);
  assert.deepEqual(corrected.orders[0].versions.map(v => v.mobile), [india, other]);
  const cleared = save(changeMobile(processCommand(corrected, 'edit order N001'), ''));
  assert.ok(!('mobile' in cleared.orders[0]) && !('mobile' in cleared.orders[0].versions[2]));
  for (const state of [save(start()), initial, corrected, cleared]) {
    const payload = JSON.stringify({format:'naap-fitting-book-backup',schemaVersion:1,exportedAt:'2026-12-13T01:00:00.000Z',state});
    assert.deepEqual(parseBackup(payload).state.orders, state.orders);
    assert.deepEqual(parseStoredBook(JSON.stringify({state})).state.draft, state.draft);
  }
  const conflict = structuredClone(saved);
  conflict.orders[0].mobile = other;
  assert.throws(() => validateBookState(conflict));
  for (const bad of ['+919876543210', '', null, 123456789]) {
    const invalid = structuredClone(initial);
    invalid.draft.mobile = bad;
    assert.throws(() => validateBookState(invalid));
    assert.equal(save(invalid).orders.length, 0);
  }
});

test('find orders by full number, suffix and labelled order ID without mixing them', () => {
  const {orders} = save(changeMobile(start(), india));
  for (const query of ['+91 98765-43210', '००९१९८७६५४३२१०', '3210', '9876543210', 'N001', 'order 1']) {
    assert.equal(listOrders(orders,{query}).length, 1, query);
  }
  assert.equal(listOrders([{...orders[0], mobile:'919876540012'}], {query:'0012'}).length, 1);
  for (const query of ['order 3210', '210', '+1 (202) 555-0124']) assert.equal(listOrders(orders,{query}).length, 0);
});
