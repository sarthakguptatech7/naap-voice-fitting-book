import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, processCommand, seedDemoState } from '../public/core.mjs';
import { assertCanRestore, parseBackup, parseStoredBook, validateBookState } from '../public/backup.mjs';

const NOW = '2026-11-27T22:30:00.000Z';
const LATER = '2026-12-12T09:00:00.000Z';
const PREFERENCES = { language: 'hi', speechLanguage: 'hi-IN', autoReadback: false };
const run = (state, ...commands) => commands.reduce((book, command) =>
  processCommand(book, command, { now: LATER, source: 'voice' }), state);

// Keep a fixed v1 fixture so future changes to the command engine cannot silently
// remove compatibility with a previously downloaded book.
function legacy() {
  const first = { customer: 'रवि', garment: 'kurta', dueDate: '2026-11-30', notes: '',
    measurements: { length: 40, chest: 38, waist: 36, shoulder: 17, sleeve: 22.5 } };
  const second = { ...first, notes: 'blue cotton — side pocket', measurements: { ...first.measurements, sleeve: 22 } };
  const order = { ...second, id: 'N001', status: 'open', version: 2, createdAt: NOW, updatedAt: LATER,
    versions: [
      { ...first, version: 1, confirmedAt: NOW, source: 'text' },
      { ...structuredClone(second), version: 2, confirmedAt: LATER, source: 'controls' },
    ] };
  return { format: 'naap-fitting-book-backup', schemaVersion: 1, exportedAt: LATER,
    state: { schemaVersion: 1, orders: [order], selectedOrderId: 'N001', draft: null,
      undoStack: [], audit: [], lastIntent: 'confirm', pendingConfirmation: false },
    preferences: { ...PREFERENCES }, practiceBook: false };
}

function withRepeat() {
  const file = legacy();
  const previous = file.state.orders[0].versions[0];
  const record = { customer: previous.customer, garment: 'kurta', notes: '', dueDate: '', basis: 'body',
    measurements: { ...previous.measurements, sleeve: 21.75 },
    copiedFrom: { orderId: 'N001', version: 1, measurements: { ...previous.measurements } } };
  file.state.orders.push({ ...record, id: 'N002', status: 'open', version: 1, createdAt: LATER, updatedAt: LATER,
    versions: [{ ...structuredClone(record), version: 1, confirmedAt: LATER, source: 'voice' }] });
  file.state.selectedOrderId = 'N002';
  return file;
}

const restore = file => parseBackup(JSON.stringify(file));

test('older v1 books preserve all versions, dates, Hindi names, source and settings after repeat export', () => {
  const original = legacy();
  const imported = parseBackup('\ufeff' + JSON.stringify(original, null, 2));
  assert.deepEqual(imported.preferences, PREFERENCES);
  assert.equal(imported.exportedAt, LATER);
  assert.equal(imported.practiceBook, false);
  assert.deepEqual(imported.state.orders, original.state.orders);
  assert.equal(imported.state.selectedOrderId, 'N001');
  assert.deepEqual(restore({ ...original, ...imported }), imported);
  const edited = run(imported.state, 'sleeve quarter inch shorter', 'review', 'confirm');
  assert.equal(edited.orders[0].measurements.sleeve, 21.75);
  assert.equal(edited.orders[0].version, 3);
  assert.deepEqual(edited.orders[0].versions.slice(0, 2), original.state.orders[0].versions);
  assert.deepEqual(restore({ ...original, state: edited }).state.orders, edited.orders);
});

test('startup recovers the durable draft but cannot resume an old confirmation, undo or command', () => {
  const { state, preferences } = legacy();
  const reviewed = run(state, 'sleeve 23', 'read back');
  assert.ok(reviewed.pendingConfirmation);
  Object.assign(reviewed, {
    pendingChoice: { action: 'repeat', orderIds: ['N001'] }, pendingField: 'sleeve',
    pendingAdjustment: { field: 'sleeve', direction: 1 },
    undoStack: [{ orders: [] }], audit: [{ source: '<img>' }], lastTranscript: 'save', message: 'Saved!',
  });
  const local = JSON.stringify({ state: reviewed, preferences, practiceBook: false, lastInputSource: 'voice', updatedAt: LATER });
  const loaded = parseStoredBook(local);
  assert.equal(loaded.updatedAt, LATER);
  assert.deepEqual(loaded.state.draft, reviewed.draft);
  assert.equal(loaded.state.pendingConfirmation, false);
  assert.equal(loaded.state.pendingChoice ?? null, null);
  assert.equal(loaded.state.pendingField ?? null, null);
  assert.equal(loaded.state.pendingAdjustment, null);
  assert.equal(loaded.state.lastTranscript, '');
  assert.deepEqual(loaded.state.audit, []);
  assert.deepEqual(loaded.state.undoStack, []);
  assert.equal(run(loaded.state, 'confirm').orders[0].version, 2);
  assert.equal(run(loaded.state, 'undo').orders.length, 1);
  assert.throws(() => parseBackup(local));
});

test('empty and partially measured new fittings are recoverable without inventing numbers or names', () => {
  for (const commands of [['new kurta'], ['new kurta for Asha', 'waist 32.25']]) {
    const state = run(createInitialState(), ...commands);
    const loaded = restore({ ...legacy(), state }).state;
    assert.deepEqual(loaded.draft, state.draft);
    assert.equal(run(loaded, 'review', 'confirm').orders.length, 0);
  }
  const stored = parseStoredBook(JSON.stringify({ state: createInitialState() }));
  assert.deepEqual(stored.preferences, { language: 'en', speechLanguage: 'en-IN', autoReadback: true });
});

test('a previous text-only note can contain comparisons, tabs and line breaks', () => {
  const file = legacy();
  const note = 'Sleeve < 23\nपॉकेट\t> 4';
  file.state.orders[0].notes = note;
  file.state.orders[0].versions[1].notes = note;
  assert.equal(restore(file).state.orders[0].notes, note);
});

test('a live repeat draft survives a restart, a new confirmation and further edits to the new job', () => {
  const original = legacy();
  const draft = run(original.state, 'repeat order N001', 'basis finished', 'sleeve 21.75', 'review');
  assert.equal(draft.pendingConfirmation, true);
  assert.equal(draft.selectedOrderId, null);
  assert.equal(draft.draft.copiedFrom.version, 2);
  const loaded = parseStoredBook(JSON.stringify({ state: draft })).state;
  assert.deepEqual(loaded.draft, draft.draft);
  const reviewed = run(loaded, 'confirm');
  assert.equal(reviewed.orders.length, 1);
  const saved = run(reviewed, 'confirm', 'mark ready', 'sleeve 21.25');
  assert.equal(saved.draft.orderId, 'N002');
  const edited = run(restore({ ...original, state: saved }).state, 'review', 'confirm');
  const clean = restore({ ...original, state: edited }).state;
  assert.deepEqual(clean.orders[0], original.state.orders[0]);
  assert.deepEqual(clean.orders[1], edited.orders[1]);
  assert.equal(clean.orders[1].status, 'ready');
  assert.equal(clean.orders[1].basis, 'finished');
  assert.equal(clean.orders[1].copiedFrom.measurements.sleeve, 22);
  assert.deepEqual(clean.orders[1].versions.map(entry => entry.measurements.sleeve), [21.75, 21.25]);
});

test('a practice book always requires explicit practice mode, even with damaged outer flags', () => {
  const state = seedDemoState(NOW);
  const practice = restore({ ...legacy(), state, practiceBook: true });
  assert.deepEqual(practice.state.orders, state.orders);
  const blank = createInitialState();
  assert.throws(() => assertCanRestore(blank, practice));
  assert.doesNotThrow(() => assertCanRestore(blank, practice, true));
  delete state.demo;
  for (const order of state.orders) delete order.demo;
  const markedByOrigin = restore({ ...legacy(), state, practiceBook: false });
  assert.equal(markedByOrigin.practiceBook, true);
  assert.throws(() => assertCanRestore(blank, markedByOrigin, false));
  assert.equal(parseStoredBook(JSON.stringify({ state, practiceBook: false })).practiceBook, true);
});

test('rechecking after preview blocks both a newly saved order and an unfinished draft', () => {
  const incoming = restore(legacy());
  const blank = createInitialState();
  assert.doesNotThrow(() => assertCanRestore(blank, incoming));
  assert.throws(() => assertCanRestore(blank, incoming, true));
  assert.throws(() => assertCanRestore(run(blank, 'new kurta'), incoming));
  assert.throws(() => assertCanRestore(legacy().state, incoming));
  assert.throws(() => assertCanRestore(seedDemoState(NOW), incoming));
  assert.throws(() => assertCanRestore(seedDemoState(NOW), restore({ ...legacy(), practiceBook: true }), true));
});

test('repeat provenance refers to the historical source version, independent of later measurements', () => {
  const file = withRepeat();
  const clean = validateBookState(file.state);
  assert.deepEqual(clean.orders, file.state.orders);
  assert.equal(clean.orders[1].copiedFrom.measurements.sleeve, 22.5);
  assert.equal(clean.orders[0].measurements.sleeve, 22);
  assert.equal(clean.orders[1].measurements.sleeve, 21.75);
  const reference = file.state.orders[1].copiedFrom;
  file.state.selectedOrderId = null;
  file.state.draft = { customer: 'रवि', orderId: null, baseVersion: 0, notes: '', garment: 'kurta', dueDate: '',
    measurements: { ...reference.measurements }, copiedFrom: reference, basis: 'finished' };
  const result = restore(file);
  assert.deepEqual(result.state.draft, file.state.draft);
  assert.equal(result.state.pendingConfirmation, false);
  file.state.draft.copiedFrom.measurements.sleeve = 99;
  assert.equal(result.state.draft.copiedFrom.measurements.sleeve, 22.5);
  assert.equal(clean.orders[1].copiedFrom.measurements.sleeve, 22.5);
});

test('a malformed historical field, stale edit, or ambiguous identity invalidates the entire import', () => {
  const corruptions = [
    file => { file.schemaVersion = 2; },
    file => { file.format = 'other'; },
    file => { file.exportedAt = '2026-02-30T09:00:00.000Z'; },
    file => { file.state.schemaVersion = 2; },
    file => { file.state.orders.push(file.state.orders[0]); },
    file => { file.state.selectedOrderId = 'N099'; },
    file => { file.state.orders[0].id = 'N01'; },
    file => { file.state.orders[0].status = 'paid'; },
    file => { file.state.orders[0].versions = []; },
    file => { file.state.orders[0].versions[0].version = 2; },
    file => { file.state.orders[0].versions[0].confirmedAt = 'yesterday'; },
    file => { file.state.orders[0].versions[0].dueDate = '2026-02-29'; },
    file => { file.state.orders[0].versions[0].garment = 'shirt'; },
    file => { file.state.orders[0].versions[0].basis = 'guess'; },
    file => { file.state.orders[0].measurements.chest = 39; },
    file => { file.state.orders[0].versions[0].measurements.sleeve = '22'; },
    file => { file.state.orders[0].versions[0].measurements.sleeve = 22.4; },
    file => { file.state.orders[0].versions[0].measurements.sleeve = 101; },
    file => { delete file.state.orders[0].versions[0].measurements.length; },
    file => { file.state.orders[0].versions[0].measurements.neck = 15; },
    file => { file.preferences.autoReadback = 'false'; },
    file => { file.practiceBook = 'false'; },
    file => { file.state.draft = run(file.state, 'sleeve 23').draft; file.state.draft.baseVersion = 1; },
    file => { file.state.draft = run(file.state, 'sleeve 23').draft; file.state.draft.orderId = 'N002'; },
    file => { file.state.draft = run(file.state, 'sleeve 23').draft; file.state.draft.measurements.sleeve = -1; },
  ];
  for (const mutate of corruptions) {
    const file = legacy();
    mutate(file);
    assert.throws(() => restore(file), Error, String(mutate));
  }
  for (const invalid of ['', null, '[]', 'null', '{}', '{', '{"state":null}']) assert.throws(() => parseBackup(invalid));
});

test('a repeat cannot silently attach to a missing, self-referential or altered historical snapshot', () => {
  for (const mutate of [
    ref => { ref.orderId = 'N002'; }, ref => { ref.orderId = 'N007'; }, ref => { ref.version = 3; },
    ref => { ref.measurements.sleeve = 22; }, ref => { ref.version = 0; },
  ]) {
    const file = withRepeat();
    const order = file.state.orders[1];
    mutate(order.copiedFrom);
    mutate(order.versions[0].copiedFrom);
    assert.throws(() => restore(file));
  }
});

test('untrusted metadata cannot inject markup, object keys or browser actions into a restored book', () => {
  for (const mutate of [
    file => { file.state.orders[0].versions[0].customer = '<script>'; },
    file => { file.state.orders[0].versions[0].source = '" onload="alert()'; },
    file => { file.state.orders[0].versions[0].notes = '<img src=x onerror=alert(1)>'; },
    file => { file.state.orders[0].versions[0].notes = 'new\u202Ebad'; },
    file => { file.preferences.language = 'constructor'; },
    file => { file.state.orders[0].versions[0].measurements.constructor = {}; },
    file => { file.state.orders[0].versions[0].measurements = JSON.parse('{"__proto__":{"injected":true}}'); },
  ]) {
    const file = legacy();
    mutate(file);
    assert.throws(() => restore(file));
  }
  const file = legacy();
  file.state.unknown = { dangerous: 'data' };
  file.state.undoStack = [JSON.parse('{"__proto__":{"injected":true}}')];
  file.preferences.onclick = 'confirm';
  const decoded = restore(file);
  assert.equal(Object.hasOwn(decoded.state, 'unknown'), false);
  assert.deepEqual(decoded.preferences, PREFERENCES);
  assert.deepEqual(decoded.state.undoStack, []);
  assert.equal({}.injected, undefined);
});
