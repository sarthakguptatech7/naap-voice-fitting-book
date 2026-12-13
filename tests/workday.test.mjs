import test from 'node:test';
import assert from 'node:assert/strict';
import { deskCommand, nextReading, promptedInput, countsFor, dayOffset, dueLabel, listOrders, localDay } from '../public/workday.mjs';
import { createInitialState, processCommand } from '../public/core.mjs';
import { parseBackup, parseStoredBook } from '../public/backup.mjs';

const today = '2026-12-10';
function slip(id, customer, dueDate, status = 'open', updatedAt = '2026-12-01T00:00:00.000Z') {
  return Object.freeze({ id, customer, dueDate, status, updatedAt });
}
const orders = Object.freeze([
  slip('N001', 'Ravi Kumar', today, 'open', '2026-12-07T13:00:00.000Z'),
  slip('N002', 'आशा', '2026-12-08', 'ready'),
  slip('N003', 'रवि शर्मा', '2026-12-12'),
  slip('N004', 'Meera', '2026-12-08'),
  slip('N005', 'Ravi Kumar', ''),
  slip('N006', 'Arjun', '2026-12-09'),
  slip('N007', 'Sana', '2026-12-11'),
  slip('N008', 'Zoya', today),
  slip('N009', 'Aman', today, 'ready', '2026-12-10T09:00:00.000Z'),
  slip('N010', 'Kiran', '2026-12-01', 'delivered'),
  slip('N011', 'Anu', '2026-12-11', 'delivered', '2026-12-09T09:00:00.000Z'),
]);
const ids = (filter, query) => listOrders(orders, { today, filter, query }).map(o => o.id);

test('local day follows the device or the requested shop time zone across midnight', () => {
  assert.equal(localDay(new Date(2026, 0, 2, 0, 1)), '2026-01-02');
  assert.equal(localDay(new Date('2026-12-31T18:29:59Z'), 'Asia/Kolkata'), '2026-12-31');
  assert.equal(localDay(new Date('2026-12-31T18:30:00Z'), 'Asia/Kolkata'), '2027-01-01');
});

test('offsets cross leap days, year boundaries and daylight saving weekends', () => {
  assert.equal(dayOffset('2024-03-01', -1), '2024-02-29');
  assert.equal(dayOffset('2026-02-28', 1), '2026-03-01');
  assert.equal(dayOffset('2026-12-31', 1), '2027-01-01');
  assert.equal(dayOffset('2026-10-31', 2), '2026-11-02');
});

test('work is chronological with newest updates breaking ties, then undated, ready and delivered', () => {
  const work = ['N004', 'N006', 'N001', 'N008', 'N007', 'N003', 'N005'];
  assert.deepEqual(ids('work'), work);
  assert.deepEqual(ids(), [...work, 'N009', 'N002', 'N011', 'N010']);
  assert.equal(listOrders(orders, { today })[0], orders[3]);
});

test('counts match filters and finished orders never count toward deadlines', () => {
  const counts = countsFor(orders, today);
  assert.deepEqual(counts, { all: 11, work: 7, late: 2, today: 2, soon: 2, ready: 2, delivered: 2 });
  for (const [key, count] of Object.entries(counts)) assert.equal(ids(key).length, count);
  assert.deepEqual(ids('late'), ['N004', 'N006']);
  assert.deepEqual(ids('today'), ['N001', 'N008']);
  assert.deepEqual(ids('soon'), ['N007', 'N003']);
  assert.deepEqual(ids('ready'), ['N009', 'N002']);
  assert.deepEqual(ids('delivered'), ['N011', 'N010']);
  assert.equal(countsFor([], today).all, 0);
  assert.equal(countsFor(orders, dayOffset(today, 1)).late, 4);
});

test('search tolerates spacing, partial names, Hindi names and Hindi or Latin digits', () => {
  assert.deepEqual(ids('all', '   '), ids('all'));
  assert.deepEqual(ids('all', ' AVi  ku '), ['N001', 'N005']);
  assert.deepEqual(ids('today', 'kumar'), ['N001']);
  assert.deepEqual(ids('all', 'वि श'), ['N003']);
  for (const query of ['n 0 0 3', ' # 3 ', '००३', '3', 'ऑर्डर एन ० ३', 'order # N003']) {
    assert.deepEqual(ids('all', query), ['N003'], query);
  }
  assert.deepEqual(ids('ready', 'N003'), []);
  assert.deepEqual(ids('all', 'N 1'), ['N001']);
  assert.deepEqual(ids('all', 'Nobody'), []);
});

test('labels are bilingual, cover missing dates, and keep completed dates neutral', () => {
  assert.equal(dueLabel(orders[3], today), '2d late');
  assert.equal(dueLabel(orders[3], today, true), '2 दिन की देरी');
  assert.equal(dueLabel(orders[0], today), 'Today');
  assert.equal(dueLabel(orders[0], today, true), 'आज');
  assert.equal(dueLabel(orders[6], today), 'Tomorrow');
  assert.equal(dueLabel(orders[6], today, true), 'कल');
  assert.equal(dueLabel(orders[2], today), '12 Dec');
  assert.match(dueLabel(orders[2], today, true), /दिस/);
  assert.equal(dueLabel(orders[4], today), 'No date');
  assert.equal(dueLabel(orders[4], today, true), 'तारीख नहीं रखी');
  assert.equal(dueLabel(orders[1], today), '8 Dec');
  assert.equal(dueLabel(orders[9], today), '1 Dec');
});

const now = '2026-12-10T10:00:00.000Z';
const run = (state, ...commands) => commands.reduce((book, text) =>
  processCommand(book, text, { now, source: 'voice' }), state);
const confirmed = () => run(createInitialState(),
  'new kurta for Ravi, length 40 chest 38 waist 36 shoulder 17 sleeve 22.5',
  'due today', 'review', 'confirm');

test('delivery and reopening change only the selected status and update time, preserving versions', () => {
  const original = run(confirmed(), 'repeat this order', 'review', 'confirm', 'show N001');
  const ready = run(original, 'mark ready');
  const delivered = processCommand(ready, 'mark delivered', { now: '2026-12-11T10:00:00Z', source: 'controls' });
  assert.equal(delivered.lastIntent, 'delivered');
  assert.equal(delivered.audit.at(-1).action, 'delivered');
  assert.equal(delivered.audit.at(-1).detail.orderId, 'N001');
  assert.deepEqual(delivered.orders[0], { ...original.orders[0], status: 'delivered', updatedAt: '2026-12-11T10:00:00.000Z' });
  assert.deepEqual(delivered.orders[1], original.orders[1]);
  assert.equal(original.orders[0].status, 'open');
  assert.equal(ready.orders[0].status, 'ready');
  for (const book of [ready, delivered]) {
    const reopened = processCommand(book, 'reopen order', { now: '2026-12-12T10:00:00Z' });
    assert.equal(reopened.lastIntent, 'reopen');
    assert.equal(reopened.orders[0].status, 'open');
    assert.deepEqual(reopened.orders[0].versions, original.orders[0].versions);
    assert.equal(run(reopened, 'mark ready').orders[0].status, 'ready');
  }
});

test('Hindi delivery and reopening commands operate on the selected slip', () => {
  const ready = run(confirmed(), 'तैयार करो');
  for (const text of ['ग्राहक को दे दिया', 'डिलीवर कर दिया']) {
    const delivered = run(ready, text);
    assert.equal(delivered.orders[0].status, 'delivered');
    const reopened = run(delivered, 'ऑर्डर दोबारा खोलो');
    assert.equal(reopened.lastIntent, 'reopen');
    assert.equal(reopened.orders[0].status, 'open');
  }
});

test('status commands reject skipped steps, unselected orders, drafts and questions', () => {
  const open = confirmed();
  const ready = run(open, 'mark ready');
  const delivered = run(ready, 'mark delivered');
  const commands = ['mark ready', 'mark delivered', 'reopen order'];
  for (const [book, attempts] of [
    [open, ['mark delivered', 'reopen order']],
    [delivered, ['mark ready', 'mark delivered']],
    [ready, ['mark delivered?', 'reopen order?', 'mark delivered and reopen order']],
    [{ ...ready, selectedOrderId: null }, commands],
    [run(ready, 'edit', 'sleeve 23', 'review'), commands],
    [run(delivered, 'edit'), commands],
  ]) {
    for (const command of attempts) {
      const refused = run(book, command);
      assert.equal(refused.lastIntent, 'clarify', command);
      assert.deepEqual(refused.orders, book.orders);
      assert.deepEqual(refused.draft, book.draft);
      assert.deepEqual(refused.audit, book.audit);
    }
  }
});

test('only an actual confirmed alteration reopens a ready or delivered order', () => {
  const ready = run(confirmed(), 'mark ready');
  for (const finished of [ready, run(ready, 'mark delivered')]) {
    const unchanged = run(finished, 'edit', 'review', 'confirm');
    assert.equal(unchanged.lastIntent, 'unchanged');
    assert.deepEqual(unchanged.orders, finished.orders);
    const reviewed = run(finished, 'sleeve 23', 'review');
    assert.deepEqual(reviewed.orders, finished.orders);
    const changed = run(reviewed, 'confirm');
    assert.equal(changed.orders[0].status, 'open');
    assert.equal(changed.orders[0].version, 2);
    assert.deepEqual(changed.orders[0].versions[0], finished.orders[0].versions[0]);
    assert.equal(changed.orders[0].versions[1].measurements.sleeve, 23);
  }
});

test('delivered records survive storage and backup, and repeat as a separate open order', () => {
  const state = run(confirmed(), 'mark ready', 'mark delivered');
  const local = parseStoredBook(JSON.stringify({ state })).state;
  assert.deepEqual(local.orders, state.orders);
  const saved = run(local, 'repeat this order', 'review', 'confirm');
  const file = { format: 'naap-fitting-book-backup', schemaVersion: 1, exportedAt: now, state: saved };
  const restored = parseBackup(JSON.stringify(file)).state;
  assert.deepEqual(restored.orders, saved.orders);
  assert.deepEqual(restored.orders[0], state.orders[0]);
  assert.equal(restored.orders[1].status, 'open');
  assert.equal(restored.orders[1].dueDate, '');
  assert.equal(restored.orders[1].copiedFrom.orderId, 'N001');
  assert.equal(restored.orders[1].copiedFrom.version, 1);
});

test('one explicit question per empty field, with a separate review and save',()=>{
  let state=processCommand(createInitialState(),'new kurta for Meera');
  for(const [field, phrase] of [['length','40'],['chest','thirty eight'],['waist','छत्तीस'],['shoulder','seventeen'],['sleeve','साढ़े बाईस']]){
    const question=nextReading(state);
    assert.equal(question.key,field);
    state=processCommand(promptedInput(state,phrase,question.key),phrase,{source:'voice'});
    assert.equal(state.lastTranscript,phrase);
    assert.equal(state.orders.length,0);
  }
  assert.deepEqual(state.draft.measurements,{length:40,chest:38,waist:36,shoulder:17,sleeve:22.5});
  assert.equal(nextReading(state),null);
  const reviewed=processCommand(state,'नाप सुनाओ',{source:'voice'});
  assert.equal(reviewed.orders.length,0);
  assert.equal(processCommand(reviewed,'पक्का',{source:'voice'}).orders.length,1);
});

test('a number outside a live prompt cannot fill a different field or change a repeat',()=>{
  const first=processCommand(createInitialState(),'new kurta for Meera');
  const state=processCommand(first,'length 40');
  assert.equal(nextReading(state).key,'chest');
  for(const input of ['38 cm','38 or 39','38?','38 and','half an inch more','length 39','0','400']) {
    assert.equal(promptedInput(state,input,'chest'),state,input);
  }
  assert.equal(promptedInput(state,'36','waist'),state);
  for(const patch of [{pendingCheck:{key:'length'}},{pendingChoice:{}},{pendingConfirmation:true},{pendingAdjustment:'less'}]){
    assert.equal(nextReading({...state,...patch}),null);
  }
  const saved=['chest 38 waist 36 shoulder 17 sleeve 22','review','confirm'].reduce((s,text)=>processCommand(s,text),state);
  const repeat=processCommand(saved,'repeat order one');
  assert.ok(repeat.draft.copiedFrom);
  assert.equal(nextReading(repeat),null);
  assert.equal(promptedInput(repeat,'23','sleeve'),repeat);
});

test('starting with a measurement works and only a truly blank draft can yield to a fresh voice job',()=>{
  const context={source:'voice',now:new Date('2026-12-13T03:00:00Z')};
  const empty=createInitialState();
  const named=deskCommand(empty,'chest 38',null,context);
  assert.equal(named.draft.measurements.chest,38);
  assert.equal(named.draft.customer,'');
  const blank=processCommand(empty,'new kurta');
  const next=deskCommand(blank,'New kurta for Meera',null,context);
  assert.equal(next.draft.customer,'Meera');
  for (const old of [named, next, processCommand(blank,'note yellow buttons'),processCommand(blank,'basis finished')]) {
    const after=deskCommand(old,'New kurta for Dev',null,context);
    assert.deepEqual(after.draft,old.draft);
    assert.equal(after.lastIntent,'clarify');
  }
  for(const text of ['38','confirm','yes','chest 37 cm','sleeve 22 and'])assert.equal(deskCommand(empty,text,null,context).draft,null,text);
});
