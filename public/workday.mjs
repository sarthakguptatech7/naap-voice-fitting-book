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
  const phone = term.replace(/[().\-‐‑–]/gu, '');
  if (/^(?:\+|00)?\d{4,15}$/u.test(phone)) {
    const digits = phone.replace(/^(?:\+|00(?=[1-9]\d{7,14}$)|0(?=[6-9]\d{9}$))/u, '');
    return order => (phone === term && order.id.includes(term)) ||
      (digits.length >= 4 && !!order.mobile?.endsWith(digits));
  }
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
  return !!(d && (d.orderId || d.copiedFrom || d.customer || d.mobile || d.dueDate || d.notes ||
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

// Spoken replies often repeat a number after a pause. Only accept a single
// exact reading, or two/three independently valid, identical readings. Never
// discard an alternative value, an unknown unit or a direction.
const speechEdges = s => s.replace(/^[\s,:]+|[\s,:.!]+$/gu,'')
  .replace(/^(?:(?:just|only|bas|sirf|सिर्फ़?|केवल|बस|ओनली|जस्ट|please)[\s,:]+)+/u,'')
  .replace(/(?:[\s,:]+(?:only|bas|sirf|ही|hi|है|hai|सिर्फ़?|केवल|बस|ओनली|please))+$/u,'')
  .trim();

function focusedNumber(raw, key, item) {
  const read = s => {
    const value = speechEdges(s);
    if (!value) return;
    return parseInspection(value,key,item).value;
  };
  const value = read(raw);
  if (Number.isFinite(value)) return value;
  const bits=raw.split(/\s*(?:,|\.(?=\s))\s*/u);
  if (bits.length>1) {
    if (bits.length>3 || bits.some(s=>!s)) return;
    const first=read(bits[0]);
    if (Number.isFinite(first) && bits.slice(1).every(s=>read(s)===first)) return first;
    return;
  }
  const clean=raw.replace(/\s+(?:inch(?:es)?|इंच)$/u,'');
  const words=clean.split(' ');
  for(const count of [2,3]) {
    if(words.length%count!==0) continue;
    const phrase=words.slice(0,words.length/count).join(' ');
    if(Array(count).fill(phrase).join(' ')===clean) return read(phrase);
  }
}

function askForReading(state, original, field, context) {
  const start=(state.draft || state.selectedOrderId) ? state :
    processCommand(state,'new kurta',{...context,source:'controls'});
  // Use the normal field hold so even a question about a previously filled
  // value blocks confirmation until the tailor answers or keeps the old fit.
  const result=processCommand(start,field.key,context);
  if(result.pendingField!==field.key) return;
  result.lastTranscript=original;
  result.message='What is the '+field.label.toLowerCase()+' in inches?';
  result.needsClarification=[result.message];
  return result;
}

// A spoken field name takes precedence over the row suggested by the UI.
// A naked number can answer a live question, or finish exactly one blank on
// a fresh draft. The normal checks still gate any change to a known value.
function followup(state,original,asked,context) {
  if(typeof original!=='string' || original.length>160 || state.pendingChoice ||
      state.pendingAdjustment) return;
  const item=state.draft ?? state.orders.find(o=>o.id===state.selectedOrderId);
  const fields=fieldsFor(item);
  const text=speechEdges(normalize(original));
  const mentions=measurementMentions(text,item);
  if(mentions.length>1) return;
  const mark=mentions[0];
  // A tentative answer must not release a hold on a large correction.
  if(state.pendingCheck?.proposed!=null && !/[?？]/u.test(text)) return;
  let field;
  let reply=text;
  if(mark) {
    field=fields.find(f=>f.key===mark.key);
    if(!field || (state.pendingCheck && state.pendingCheck.key!==field.key)) return;
    const left=speechEdges(text.slice(0,mark.index));
    if(left && !/^(?:the|its|his|her|इसकी|उसकी|iski|uski)$/u.test(left)) return;
    reply=speechEdges(text.slice(mark.end));
    if(!state.pendingCheck && /^(?:only|just|bas|sirf|सिर्फ़?|केवल|बस|ओनली|ही|hi|is|is (?:left|missing)|should be|hai|है|ki|ka|की|का|रखना है|होनी चाहिए|बाकी|baaki)?[?？]?$/u.test(reply)) {
      return askForReading(state,original,field,context);
    }
    reply=speechEdges(reply.replace(/^(?:is|hai|है|should be)[\s,:]+/u,''));
  } else {
    if(!item || state.pendingConfirmation || (!state.draft && !state.pendingCheck)) return;
    if(state.pendingField) field=fields.find(f=>f.key===state.pendingField);
    else if (state.needsClarification?.length || item.copiedFrom || item.orderId) return;
    else if (asked) {
      field=nextReading(state);
      if(field?.key!==asked) return;
    } else {
      const remaining=fields.filter(f=>!Number.isFinite(item.measurements[f.key]));
      if(remaining.length!==1) return;
      field=remaining[0];
    }
  }
  if(!field || !reply) return;
  const value=focusedNumber(reply.replace(/[?？]+$/u,''),field.key,item);
  if(!Number.isFinite(value)) {
    // Keep the same question active after conflicting numbers. A different
    // named field, unit conversion or instruction goes through the usual path.
    const parts=reply.replace(/[?？]$/u,'').split(/[,\s]+/u);
    if(!mark && !state.pendingCheck && state.pendingField && parts.length>1 &&
        parts.every(s=>/^(?:\d+(?:\.\d+)?|or|या|ya|and|aur|और)$/u.test(s))) {
      return askForReading(state,original,field,context);
    }
    return;
  }
  if (/[?？]/u.test(reply)) return askForReading(state,original,field,context);
  const output=enterCommand(state,field.key+' '+value,null,context);
  output.lastTranscript=original;
  return output;
}

export function deskCommand(state, text, asked, context) {
  if(context.source!=='controls'){
    const reply=followup(state,text,asked,context);
    if(reply) return reply;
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
