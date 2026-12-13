import { fieldsFor, validGarment, maxInches } from './garments.mjs';
import { validTag } from './yaad.mjs';
import { validMobile } from './mobile.mjs';
import { createInitialState } from './core.mjs';

// Older exports pretty-printed the entire undo history, including order snapshots.
// Check the file size before reading it as well as here, before parsing.
export const MAX_BACKUP_BYTES = 24 * 1024 * 1024;

const BASE_KEYS = ['customer', 'mobile', 'garment', 'dueDate', 'measurements', 'notes', 'basis', 'copiedFrom'];
const ORDER_KEYS = new Set([...BASE_KEYS, 'id', 'status', 'version', 'versions', 'demo', 'createdAt', 'updatedAt']);
const VERSION_KEYS = new Set([...BASE_KEYS, 'version', 'confirmedAt', 'source']);
const DRAFT_KEYS = new Set([...BASE_KEYS, 'orderId', 'baseVersion']);
const LINEAGE_KEYS = new Set(['orderId', 'version', 'measurements']);
// Old free-text notes may include comparisons ("sleeve < 23") and line breaks.
// Treat notes as text at the point of rendering, never as HTML.
const UNSAFE_NOTE = /<\/?[a-z!?]|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/iu;

function check(condition, message = 'Invalid or damaged Naap book.') {
  if (!condition) throw new Error(message);
}

function object(value, keys) {
  check(value && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype);
  for (const key of Object.keys(value)) {
    check(key !== '__proto__' && key !== 'prototype' && key !== 'constructor' && (!keys || keys.has(key)));
  }
  return value;
}

function decode(text) {
  check(typeof text === 'string' && text.length > 0, 'Choose a Naap JSON file.');
  check(text.length <= MAX_BACKUP_BYTES && new TextEncoder().encode(text).length <= MAX_BACKUP_BYTES, 'Backup is too large.');
  let data;
  try { data = JSON.parse(text.replace(/^\ufeff/u, '')); }
  catch { throw new Error('Could not read this JSON file.'); }
  return object(data);
}

function timestamp(text) {
  check(typeof text === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u.test(text)
    && Number.isFinite(Date.parse(text)) && new Date(text).toISOString() === text, 'Invalid timestamp.');
  return text;
}

function dueDate(text) {
  if (text === '') return text;
  check(typeof text === 'string' && /^(?:20\d\d|2100)-\d\d-\d\d$/u.test(text)
    && Number.isFinite(Date.parse(text)) && new Date(text).toISOString().slice(0, 10) === text, 'Invalid delivery date.');
  return text;
}

function orderId(id) {
  check(typeof id === 'string' && /^N(?:\d{3}|[1-9]\d{3,8})$/u.test(id) && id !== 'N000', 'Invalid order number.');
  return id;
}

function measurements(raw, garment, partial = false) {
  const FIELD_KEYS = new Set(fieldsFor(garment).map(f=>f.key));
  object(raw, FIELD_KEYS);
  const values = {};
  for (const key of FIELD_KEYS) {
    if (partial && !Object.hasOwn(raw, key)) continue;
    const number = raw[key];
    check(Number.isFinite(number) && number >= 1 && number <= maxInches(garment,key) && Number.isInteger(number * 4), 'Invalid measurement.');
    values[key] = number;
  }
  return values;
}

function sameMeasurements(a, b) {
  return Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key=>a[key]===b[key]);
}

function sameOrigin(a, b) {
  return a?.orderId === b?.orderId && a?.version === b?.version
    && (!a || sameMeasurements(a.measurements, b.measurements));
}

function fitting(raw, draft = false) {
  const { customer, garment, notes, basis, copiedFrom } = raw;
  check(typeof customer === 'string' && customer.length <= 60
    && ((draft && customer === '') || /^[\p{L}\p{M}][\p{L}\p{M} .’'-]*$/u.test(customer)), 'Invalid customer name.');
  check(validGarment(garment) && typeof notes === 'string' && notes.length <= 300 && !UNSAFE_NOTE.test(notes), 'Invalid garment or notes.');
  const record = { customer, garment, notes, dueDate: dueDate(raw.dueDate), measurements: measurements(raw.measurements, garment, draft) };
  if (raw.mobile !== undefined) {
    check(validMobile(raw.mobile), 'Invalid mobile number.');
    record.mobile = raw.mobile;
  }
  if (basis !== undefined) {
    check(['body', 'finished', 'unspecified'].includes(basis), 'Invalid measurement convention.');
    record.basis = basis;
  }
  if (copiedFrom !== undefined && copiedFrom !== null) {
    object(copiedFrom, LINEAGE_KEYS);
    check(Number.isSafeInteger(copiedFrom.version) && copiedFrom.version > 0, 'Invalid source version.');
    record.copiedFrom = {
      orderId: orderId(copiedFrom.orderId),
      version: copiedFrom.version,
      measurements: measurements(copiedFrom.measurements, garment),
    };
  }
  return record;
}

function readOrder(raw) {
  object(raw, ORDER_KEYS);
  const id = orderId(raw.id);
  const record = fitting(raw);
  check(['open', 'ready', 'delivered'].includes(raw.status) && (raw.demo === undefined || typeof raw.demo === 'boolean'));
  check(Array.isArray(raw.versions) && raw.versions.length > 0 && raw.versions.length === raw.version, 'Incomplete version history.');
  const versions = raw.versions.map((version, index) => {
    object(version, VERSION_KEYS);
    check(version.version === index + 1, 'Out-of-sequence version.');
    check(typeof version.source === 'string' && /^[a-zA-Z0-9_. -]{1,40}$/u.test(version.source), 'Invalid input source.');
    const snapshot = fitting(version);
    check(snapshot.garment===record.garment && sameOrigin(snapshot.copiedFrom, record.copiedFrom), 'Conflicting source records.');
    return { ...snapshot, version: version.version, confirmedAt: timestamp(version.confirmedAt), source: version.source };
  });
  const latest = versions.at(-1);
  check(latest.customer === record.customer && latest.mobile === record.mobile && latest.dueDate === record.dueDate && latest.notes === record.notes
    && (latest.basis ?? 'unspecified') === (record.basis ?? 'unspecified')
    && sameMeasurements(latest.measurements, record.measurements), 'Current order differs from its latest confirmed version.');
  const createdAt = timestamp(raw.createdAt);
  const updatedAt = timestamp(raw.updatedAt);
  check(createdAt === versions[0].confirmedAt, 'Conflicting order creation date.');
  const order = { ...record, id, status: raw.status, version: raw.version, versions, createdAt, updatedAt };
  if (raw.demo === true) order.demo = true;
  return order;
}

function checkOrigin(record, orders) {
  const ref = record.copiedFrom;
  if (!ref) return;
  const source = orders.get(ref.orderId)?.versions[ref.version - 1];
  const target = record.id ?? record.orderId;
  check(source && record.garment===source.garment && (!target || Number(ref.orderId.slice(1)) < Number(target.slice(1)))
    && sameMeasurements(source.measurements, ref.measurements), 'Missing or inconsistent source fitting.');
}

/** Validate durable records only. Restoring a session never authorises a pending save. */
export function validateBookState(raw) {
  object(raw);
  check(raw.schemaVersion === 1 && Array.isArray(raw.orders) && raw.orders.length <= 10000);
  check(raw.demo === undefined || typeof raw.demo === 'boolean');
  const state = createInitialState();
  const orders = new Map();
  for (const item of raw.orders) {
    const order = readOrder(item);
    check(!orders.has(order.id), 'Duplicate order number.');
    orders.set(order.id, order);
    state.orders.push(order);
    if (order.demo || order.versions.some(version => version.source === 'fictional-demo')) state.demo = true;
  }
  if (raw.demo) state.demo = true;
  if (raw.approvedFits!==undefined) {
    check(Array.isArray(raw.approvedFits) && raw.approvedFits.length<=state.orders.reduce((n,o)=>n+o.versions.length,0),'Invalid preferred fits.');
    const seen=new Set();
    state.approvedFits=raw.approvedFits.map(pin=>{
      const {id,version,label,at}=object(pin,new Set(['id','version','label','at']));
      const snapshot=orders.get(orderId(id))?.versions[version-1];
      const tag=id+':'+version;
      check(Number.isSafeInteger(version) && version>0 && snapshot?.basis==='finished' &&
        validTag(label) && !seen.has(tag),'Check the preferred fit references.');
      seen.add(tag);
      return {id,version,label,at:timestamp(at)};
    });
  }
  for (const order of state.orders) checkOrigin(order, orders);
  if (raw.selectedOrderId != null) {
    state.selectedOrderId = orderId(raw.selectedOrderId);
    check(orders.has(state.selectedOrderId), 'Unknown selected order.');
  }
  if (raw.draft != null) {
    const draft = object(raw.draft, DRAFT_KEYS);
    const record = fitting(draft, true);
    check(draft.orderId === null || typeof draft.orderId === 'string', 'Invalid draft order.');
    const original = draft.orderId === null ? null : orders.get(orderId(draft.orderId));
    check(draft.orderId === state.selectedOrderId && (original ? record.garment===original.garment && draft.baseVersion === original.version
      && sameOrigin(record.copiedFrom, original.copiedFrom) : draft.baseVersion === 0), 'Draft does not match its original order.');
    state.draft = { ...record, orderId: draft.orderId, baseVersion: draft.baseVersion };
    checkOrigin(state.draft, orders);
  }
  // Recover an unresolved measurement question, never an earlier approval
  // or a proposed value that could count as the first of two readings.
  if (raw.pendingCheck != null) {
    const key=raw.pendingCheck?.key;
    const fit=state.draft ?? orders.get(state.selectedOrderId);
    if (fieldsFor(fit).some(f=>f.key===key) && Number.isFinite(fit?.measurements?.[key])) {
      state.pendingCheck={key,before:fit.measurements[key],proposed:null};
      if(raw.pendingCheck.multiple===true)state.pendingCheck.multiple=true;
    }
  }
  return state;
}

function book(data) {
  const state = validateBookState(data.state);
  const raw = data.preferences === undefined ? {} : object(data.preferences);
  const { language = 'en', speechLanguage = 'en-IN', autoReadback = true } = raw;
  check(['en', 'hi'].includes(language) && ['en-IN', 'hi-IN'].includes(speechLanguage)
    && typeof autoReadback === 'boolean', 'Invalid language or speech settings.');
  check(data.practiceBook === undefined || typeof data.practiceBook === 'boolean');
  const practiceBook = Boolean(data.practiceBook || state.demo);
  if (practiceBook) state.demo = true;
  return { state, preferences: { language, speechLanguage, autoReadback }, practiceBook };
}

/** Parse a downloaded v1 backup without touching browser storage or the open book. */
export function parseBackup(text) {
  const data = decode(text);
  check(data.format === 'naap-fitting-book-backup' && data.schemaVersion === 1, 'Unsupported Naap backup format.');
  return { ...book(data), exportedAt: timestamp(data.exportedAt) };
}

/** The browser's local storage envelope has no backup format or export timestamp. */
export function parseStoredBook(text) {
  const data = decode(text);
  return { ...book(data), updatedAt: data.updatedAt === undefined ? null : timestamp(data.updatedAt) };
}

/** Recheck immediately before saving. Practice imports require an explicit practice destination. */
export function assertCanRestore(currentState, incoming, asPractice = false) {
  check(Array.isArray(currentState?.orders) && currentState.orders.length === 0 && currentState.draft === null,
    'Restore requires an empty book with no unfinished fitting.');
  check(typeof incoming?.practiceBook === 'boolean' && incoming.practiceBook === asPractice
    && (!incoming.state?.demo || asPractice), 'Choose the correct book for this backup.');
  check(!currentState.demo || asPractice, 'Leave practice before restoring a real book.');
}
