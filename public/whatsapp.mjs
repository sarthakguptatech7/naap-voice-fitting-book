import {validMobile} from './mobile.mjs';
import {shareText} from './slip.mjs';

const pairingKey = 'naap.wa.tab.v1';

export function pairTab(page) {
  const hash = page.location.hash;
  let token = '';
  if (hash.startsWith('#wa-link=')) {
    page.history.replaceState(null, '', page.location.pathname + page.location.search);
    token = hash.slice('#wa-link='.length);
    if (!/^[\w-]{43}$/.test(token)) return '';
    try { page.sessionStorage.setItem(pairingKey, token); } catch {}
  } else {
    try { token = page.sessionStorage.getItem(pairingKey) || ''; } catch {}
  }
  return /^[\w-]{43}$/.test(token) ? token : '';
}

export function forgetTab(page) {
  try { page.sessionStorage.removeItem(pairingKey); } catch {}
}

// Only the transition from an explicitly reviewed draft to a persisted new job
// can initiate a message. Opening a book, edits and restored backups never send.
export function newRecipient(before, after, saved, practice) {
  if (!saved || practice || before.demo || after.demo || !before.pendingConfirmation ||
    before.draft?.orderId || !validMobile(before.draft?.mobile) || after.draft ||
    after.lastIntent !== 'confirm' || after.needsClarification?.length ||
    after.orders.length !== before.orders.length + 1) return null;
  const order = after.orders.find(o => o.id === after.selectedOrderId);
  if (!order || order.demo || order.version !== 1 || order.versions?.length !== 1 ||
    order.mobile !== before.draft.mobile || order.versions[0].mobile !== order.mobile ||
    order.customer !== before.draft.customer || before.orders.some(o => o.id === order.id)) return null;
  return order;
}

export function slipMessage(order, language) {
  if (order?.demo || !validMobile(order?.mobile)) throw Error('No recipient');
  return shareText(order, language).replace(/^([^\n]+)\n/, '*$1*\n');
}

export function manualLink(order, language) {
  const message = slipMessage(order, language);
  return 'https://wa.me/' + order.mobile + '?text=' + encodeURIComponent(message);
}

export async function bridgeRequest(token, action, data = {}, request = fetch) {
  if (!/^[\w-]{43}$/.test(token) || !['send','status'].includes(action)) return 'offline';
  const control = new AbortController();
  const timer = setTimeout(() => control.abort(), action === 'send' ? 75000 : 20000);
  try {
    const response = await request('http://127.0.0.1:39741/' + action, {
      method:'POST', headers:{'Content-Type':'application/json','X-Naap-Token':token},
      signal:control.signal, mode:'cors', credentials:'omit', redirect:'error',
      cache:'no-store', referrerPolicy:'no-referrer', body:JSON.stringify(data)
    });
    const {status} = await response.json();
    if (action === 'status') return response.ok && status === 'ready' ? 'ready' : 'offline';
    if (response.ok && status === 'sent') return 'sent';
    return status === 'failed' ? 'failed' : 'unknown';
  } catch { return action === 'send' ? 'unknown' : 'offline'; }
  finally { clearTimeout(timer); }
}

function key(order) { return 'naap.wa.v1.' + order.id + '.' + order.version + '.' + order.createdAt; }

export function sender(store, request = fetch) {
  const pending = new Map();
  function receipt(order) {
    if (pending.has(key(order))) return 'sending';
    try {
      const value = store.getItem(key(order));
      return value === 'sending' ? 'unknown' : value;
    } catch { return null; }
  }
  async function send(token, order, language) {
    if (!token || order?.version !== 1 || order.demo || !validMobile(order.mobile)) return 'failed';
    const prior = receipt(order);
    if (prior) return prior;
    const k = key(order);
    let outcome = 'failed';
    try {
      store.setItem(k, 'sending');
      pending.set(k, true);
      const record = JSON.stringify([order.id,order.version,order.createdAt,order.mobile,order.versions[0].confirmedAt]);
      const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(record));
      const id = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2,'0')).join('');
      outcome = await bridgeRequest(token, 'send', {id,mobile:order.mobile,text:slipMessage(order,language)}, request);
    } catch { /* A missing local receipt store must never cause an untracked send. */ }
    finally {
      pending.delete(k);
      try { store.setItem(k, outcome); } catch {}
    }
    return outcome;
  }
  return {receipt,send};
}
