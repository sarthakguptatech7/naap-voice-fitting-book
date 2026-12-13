import { fieldsFor, garmentKey, garmentMentions, maxInches } from './garments.mjs';
import { processCommand, parseInspection, parseNumber, normalize, measurementMentions } from './core.mjs';

// Calendar days are stored without a time. Resolve the shop's day once, then
// use UTC for arithmetic so that a daylight saving change never shifts a date.
export function localDay(date = new Date(), timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone,
  }).formatToParts(date);
  return ['year', 'month', 'day'].map(key => parts.find(p => p.type === key).value).join('-');
}

const DAY = 86_400_000;
export function dayOffset(iso, n) {
  return new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
}

function group(order, today) {
  if (order.status === 'ready' || order.status === 'delivered') return order.status;
  if (!order.dueDate) return 'undated';
  if (order.dueDate < today) return 'late';
  return order.dueDate === today ? 'today' : 'soon';
}

const priority = { late: 0, today: 1, soon: 2, undated: 3, ready: 4, delivered: 5 };
const unfinished = key => key !== 'ready' && key !== 'delivered';

export function countsFor(orders, today = localDay()) {
  const counts = { all: orders.length, late: 0, today: 0, work: 0, ready: 0, soon: 0, delivered: 0 };
  for (const order of orders) {
    const key = group(order, today);
    if (unfinished(key)) counts.work++;
    if (key !== 'undated') counts[key]++;
  }
  return counts;
}

function compact(value) {
  return value.normalize('NFKC').toLowerCase()
    .replace(/[०-९]/g, d => String('०१२३४५६७८९'.indexOf(d)))
    .replace(/[\s\u200b-\u200d]/g, '').replace(/’/g, "'");
}

function searchFor(query) {
  const term = compact(query ?? '');
  if (!term) return () => true;
  const digits = term.match(/^(?:order|job|slip|ऑर्डर|आर्डर|पर्ची|काम)?(?:number|no\.?|नंबर|नम्बर)?#?(?:n|एन)?(\d+)$/u)?.[1];
  if (!digits) {
    const garment = garmentKey(query.trim());
    return order => compact(order.customer).includes(term) || order.id.toLowerCase().includes(term) ||
      (!!garment && order.garment === garment);
  }
  // Bare digits can appear anywhere. With a label, match the beginning of the
  // slip number or the whole number with leading zeroes omitted.
  if (term === digits) return order => order.id.includes(digits);
  return order => order.id.slice(1).startsWith(digits) || Number(order.id.slice(1)) === Number(digits);
}

export function listOrders(orders, { today = localDay(), filter = 'all', query = '' } = {}) {
  const matches = searchFor(query);
  return orders.filter(order => {
    const key = group(order, today);
    return (filter === 'all' || (filter === 'work' ? unfinished(key) : key === filter)) && matches(order);
  }).sort((a, b) => {
    const key = group(a, today);
    const rank = priority[key] - priority[group(b, today)];
    if (rank) return rank;
    if ((key === 'late' || key === 'soon') && a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
      || Number(b.id.slice(1)) - Number(a.id.slice(1));
  });
}

const shortDate = locale => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
const englishDate = shortDate('en-IN');
const hindiDate = shortDate('hi-IN');

export function dueLabel(order, today = localDay(), hi = false) {
  if (!order.dueDate) return hi ? 'तारीख नहीं रखी' : 'No date';
  const due = Date.parse(order.dueDate);
  const days = (due - Date.parse(today)) / DAY;
  if (days < 0 && unfinished(order.status)) return hi ? `${-days} दिन की देरी` : `${-days}d late`;
  if (days === 0) return hi ? 'आज' : 'Today';
  if (days === 1) return hi ? 'कल' : 'Tomorrow';
  return (hi ? hindiDate : englishDate).format(due);
}


// Only a named new fitting can prompt for a missing number. A spoken number
// can never replace an existing size merely because a row has focus.
export function nextReading(state) {
  const d = state.draft;
  if (!d?.customer || d.orderId || d.copiedFrom || state.pendingChoice ||
      state.pendingAdjustment || state.pendingCheck || state.pendingConfirmation) return null;
  return fieldsFor(d).find(f => (!state.pendingField || state.pendingField === f.key) &&
    !Number.isFinite(d.measurements[f.key])) || null;
}

export function promptedInput(state, text, asked) {
  if (!asked || nextReading(state)?.key !== asked || state.pendingField ||
      /[?？]/u.test(text) || !Number.isFinite(parseInspection(text, asked, state.draft).value)) return state;
  return {...state, pendingField:asked};
}

// A fresh blank form should accept a named fitting even after New order was
// tapped. Never replace a note, due date, measurement or customer in progress.
export function hasDraftDetails(d) {
  return !!(d && (d.orderId || d.copiedFrom || d.customer || d.dueDate || d.notes ||
    (d.basis && d.basis !== 'unspecified') || Object.values(d.measurements).some(Number.isFinite)));
}

// Cloth is often sold in metres or yards. Convert only an absolute fabric
// length on a drape. Keep the original transcript and show any rounding.
function fabricCommand(state, text, asked) {
  if(typeof text!=='string'||text.length>700||state.pendingChoice||state.pendingCheck||
      state.pendingAdjustment||/^(?:note|notes|नोट)\s/iu.test(text.trim()))return;
  const raw=normalize(text);
  const units=[...raw.matchAll(/(?<![\p{L}\p{M}])(?:metres?|meters?|mtrs?|m|yards?|yds?|मीटर|गज|गज़)(?![\p{L}\p{M}])/gu)];
  if(units.length!==1)return;
  const garment=garmentMentions(raw)[0]?.key??state.draft?.garment;
  if(maxInches(garment,'length')!==400)return;
  const unit=units[0], tags=measurementMentions(raw,garment), prev=tags.filter(t=>t.end<=unit.index).at(-1);
  if(prev?prev.key!=='length':(asked!=='length'||nextReading(state)?.key!=='length'))return;
  const start=prev?.end??0;
  const amount=parseNumber(raw.slice(start,unit.index).trim().replace(/^(?:is|है|hai|:)\s*/u,''));
  if(!(amount>0))return;
  const yards=/^(?:y|ग)/u.test(unit[0]), exact=amount*(yards?36:100/2.54);
  const inches=Math.round(exact*4)/4;
  if(inches<1 || inches>400)return;
  const after=raw.slice(unit.index+unit[0].length);
  if(after&&!/^[\s,;.!]/u.test(after))return;
  return {amount,yards,inches,rounded:Math.abs(inches-exact)>1e-7,
    canonical:raw.slice(0,start)+' '+inches+after};
}

export function deskCommand(state, text, asked, context) {
  if(context.source!=='controls'){
    const conversion=fabricCommand(state,text,asked);
    if(conversion) {
      const {canonical,...detail}=conversion;
      const result=enterCommand(state,canonical,asked,context);
      result.lastTranscript=text;
      if(result.lastIntent==='draft' && result.draft?.measurements?.length===detail.inches &&
        maxInches(result.draft,'length')===400)result.fabricConversion=detail;
      return result;
    }
  }
  return enterCommand(state,text,asked,context);
}
function enterCommand(state,text,asked,context) {
  const input = context.source === 'controls' ? state : promptedInput(state, text, asked);
  const result = processCommand(input, text, context);
  if (context.source === 'controls' || !result.needsClarification?.length ||
      state.pendingChoice || state.pendingCheck || state.pendingField || state.pendingAdjustment ||
      state.selectedOrderId || hasDraftDetails(state.draft)) return result;
  if (state.draft) {
    const start = processCommand({...state, draft:null}, text, context);
    if (['open', 'repeat', 'edit'].includes(start.lastIntent)) return start;
  } else {
    const blank = processCommand(state, 'new kurta', {...context,source:'controls'});
    const entered = processCommand(blank, text, context);
    if (entered.lastIntent === 'draft' && (entered.draft?.customer ||
        Object.values(entered.draft?.measurements || {}).some(Number.isFinite))) return entered;
  }
  return result;
}
