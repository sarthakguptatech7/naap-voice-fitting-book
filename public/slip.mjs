import { fieldsFor, garmentLabel } from './garments.mjs';

export function displayNumber(value) {
  if (!Number.isFinite(value)) return '—';
  const whole = Math.floor(value), part = Math.round((value - whole) * 100);
  const fraction = ({25:'¼',50:'½',75:'¾'})[part];
  return fraction ? `${whole || ''}${fraction}` : String(value);
}

export function basisName(item, language) {
  const hi = language === 'hi';
  if (item.basis === 'body') return hi ? 'शरीर का नाप' : 'Body measurements';
  if (item.basis === 'finished') return hi ? (item.garment==='kurta'?'तैयार कुर्ते का नाप':'तैयार पोशाक का नाप') : 'Finished '+garmentLabel(item).toLowerCase()+' measurements';
  return hi ? 'नाप का प्रकार तय नहीं' : 'Measurement type unspecified';
}

// A new garment compares with the exact source snapshot. An alteration
// compares with the previous confirmed version of this same garment.
export function referenceFit(item, orders) {
  if (!item) return null;
  if (item.orderId) {
    const previous = orders.find(o => o.id === item.orderId)?.versions.find(v => v.version === item.baseVersion);
    if (previous) return { ...previous, orderId:item.orderId };
  }
  if (item.versions?.length > 1) return { ...item.versions.at(-2), orderId:item.id };
  return item.copiedFrom || null;
}

export function differences(item, original) {
  if (!original) return [];
  return fieldsFor(item).filter(f => original.measurements[f.key] !== item.measurements[f.key]).map(f => ({
    field:f, from:original.measurements[f.key], to:item.measurements[f.key]
  }));
}

function spoken(value, hi) {
  if (!Number.isFinite(value)) return hi ? 'बाकी' : 'missing';
  const part = value % 1;
  const suffix = hi ? {0.25:' और एक चौथाई',0.5:' और आधा',0.75:' और तीन चौथाई'}
                     : {0.25:' and a quarter',0.5:' and a half',0.75:' and three quarters'};
  return suffix[part] ? Math.floor(value) + suffix[part] : String(value);
}

export function describeFit(item, original, language) {
  const hi = language === 'hi';
  const measure = field => hi ? field.hi : field.label;
  const fields = fieldsFor(item).map(field => measure(field) + ' ' + spoken(item.measurements[field.key],hi));
  const unit = hi ? 'इंच' : 'inches';
  const pieces = [item.customer || (hi ? 'नाम बाकी' : 'Name missing')];
  if (item.id) pieces.push(item.id + (hi ? ' संस्करण ' : ' version ') + item.version);
  else if (item.orderId) pieces.push((hi ? 'बदलाव ' : 'Alter ') + item.orderId);
  else if(item.garment==='kurta') pieces.push(hi ? 'नया कुर्ता' : 'New kurta');
  if(item.garment!=='kurta'||item.id||item.orderId) pieces.push(garmentLabel(item,hi));
  if (original) {
    pieces.push((hi ? 'पिछली पर्ची ' : 'From ') + original.orderId + (hi ? ' संस्करण ' : ' version ') + original.version);
    for (const {field,from,to} of differences(item, original)) {
      pieces.push(measure(field) + ' ' + spoken(from,hi) + (hi ? ' से ' : ' to ') + spoken(to,hi) + ' ' + unit);
    }
  }
  pieces.push(basisName(item,language), (hi ? 'सभी नाप इंच में। ' : 'All in inches. ') + fields.join(', '));
  if (item.dueDate) pieces.push((hi ? 'देने की तारीख ' : 'Due ') + item.dueDate);
  if (item.notes) pieces.push((hi ? 'नोट ' : 'Note ') + item.notes);
  return pieces.join(hi ? '। ' : '. ') + (hi ? '।' : '.');
}

export function shareText(order, language, practice = false) {
  const hi = language === 'hi';
  if (!order?.id || !order.versions?.length || order.versions.at(-1).version !== order.version) throw Error('Unconfirmed fitting');
  const lines = [
    practice || order.demo ? (hi ? 'अभ्यास की पर्ची' : 'PRACTICE SLIP') : '',
    'Naap · ' + order.id + ' · v' + order.version,
    order.customer + ' · ' + garmentLabel(order,hi),
    basisName(order,language) + (hi ? ' · इंच' : ' · inches'),
    ...fieldsFor(order).map(field => (hi ? field.hi : field.label) + '  ' + displayNumber(order.measurements[field.key]) + '″'),
    order.notes && (hi ? 'नोट · ' : 'Note · ') + order.notes,
    order.dueDate && (hi ? 'देने की तारीख · ' : 'Due · ') + order.dueDate,
    (hi ? 'पुष्टि · ' : 'Confirmed · ') + new Intl.DateTimeFormat(hi?'hi-IN':'en-IN',{
      dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'
    }).format(new Date(order.versions.at(-1).confirmedAt)) + ' IST'
  ];
  return lines.filter(Boolean).join('\n');
}
